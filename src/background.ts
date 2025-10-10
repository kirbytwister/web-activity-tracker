import { tracker } from "./lib/tracker"

const validUrlProtocols = ["http:", "https:"]

export const isValidURL = (url: string) => {
	if (!URL.canParse(url)) return false

	console.log(new URL(url))

	return validUrlProtocols.includes(new URL(url).protocol)
}

chrome.runtime.onStartup.addListener(async () => {
	const tab = await chrome.tabs.getCurrent()
	if (tab?.id && tab?.url && isValidURL(tab.url)) {
		// If not paused, track normally
		await tracker.startTracking(tab.id, tab.url)
	}
})

// Track tab activation even when paused to know which tab should be active on resume
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
	const tab = await chrome.tabs.get(tabId).catch(() => undefined)
	if (tab?.url && isValidURL(tab.url)) {
		// If not paused, track normally
		if (!tracker.paused) {
			await tracker.startTracking(tabId, tab.url)
		}
	}
})

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
	if (tracker.paused) return
	console.log("Tab updated", tabId, changeInfo, tab)

	// Case for navigation from chrome://newtab
	if (
		tracker.activeTab &&
		tracker.activeTab.tabId === tabId &&
		!tracker.activeTab.url &&
		tab?.url &&
		isValidURL(tab.url)
	) {
		console.log("Navigation from chrome://newtab detected, tracking:", tab.url)
		await tracker.startTracking(tabId, tab.url)
		return
	}

	if (changeInfo.url && tab?.url) {
		console.log("URL changed from", changeInfo.url, "to", tab.url)
		if (isValidURL(tab.url)) {
			console.log("Valid URL navigation detected, tracking:", tab.url)
			await tracker.startTracking(tabId, tab.url)
			return
		}
	}

	if (
		(!tracker.activeTab || tabId === tracker.activeTab.tabId) &&
		changeInfo.status === "complete" &&
		tab?.url
	) {
		await tracker.startTracking(tabId, tab.url)
	}
})

// Handle new tabs created while paused
chrome.tabs.onCreated.addListener(async (tab) => {
	if (tracker.paused) return
	console.log("New tab created", tab)
	// If not paused and this is the active tab, start tracking
	if (tab.active && tab.url && isValidURL(tab.url) && tab.id) {
		await tracker.startTracking(tab.id, tab.url)
	}
})

chrome.idle.setDetectionInterval(60)
chrome.idle.onStateChanged.addListener((state) => {
	console.log(`Idle state changed to ${state}`)
})

chrome.runtime.onConnect.addListener((port) => {
	tracker.ports.add(port)
	port.postMessage({ type: "STATE", payload: tracker })

	port.onMessage.addListener(async (msg) => {
		switch (msg?.type) {
			case "CMD_PAUSE":
				tracker.paused = true
				await tracker.stopTracking()
				break
			case "CMD_RESUME":
				tracker.paused = false
				await tracker.resumeTracking()
				break
			case "CMD_TOGGLE":
				console.log(tracker.ports)
				console.log("Current state:", tracker.paused)
				tracker.paused = !tracker.paused
				if (tracker.paused) {
					await tracker.stopTracking()
				} else {
					await tracker.resumeTracking()
				}
				break
			case "CMD_GET_STATE":
				port.postMessage({ type: "STATE", payload: tracker })
				break
			default:
				console.log(`Unknown command: ${msg.type}`)
				break
		}
	})

	port.onDisconnect.addListener(() => tracker.ports.delete(port))
})
