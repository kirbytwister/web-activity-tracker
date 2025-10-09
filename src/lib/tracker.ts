import { isValidURL } from "@/background"

const getDomain = (url?: string | null) => {
	if (!url) return null
	try {
		return new URL(url).hostname.replace(/^www\./, "")
	} catch {
		return null
	}
}

class Tracker {
	activeTab: {
		tabId: number | null
		url: string | null
		domain: string | null
		since: number | null
	}
	paused: boolean
	ports: Set<chrome.runtime.Port>

	constructor() {
		this.activeTab = { tabId: null, url: null, domain: null, since: null }
		this.paused = false
		this.ports = new Set<chrome.runtime.Port>()
	}

	static getState(): Tracker {
		return tracker
	}

	private broadcast() {
		const payload = JSON.parse(JSON.stringify(tracker))

		for (const p of this.ports) p.postMessage({ type: "STATE", payload })
	}

	async startTracking(tabId: number, url?: string) {
		const domain = getDomain(url)
		if (tracker.paused || !url) {
			return
		}
		// Don't track if domain is null/invalid (like chrome:// URLs)
		if (!domain) {
			console.log("No valid domain found, clearing tracking")
			tracker.activeTab = { tabId: null, url: null, domain: null, since: null }
			this.broadcast()
			return
		}
		await this.stopTracking()
		tracker.activeTab = { tabId, url, domain, since: Date.now() }
		this.broadcast()
	}

	async stopTracking() {
		const activeTab = this.activeTab
		if (!activeTab || !activeTab.since) {
			tracker.activeTab = { tabId: null, url: null, domain: null, since: null }
			return
		}
		tracker.activeTab = { tabId: null, url: null, domain: null, since: null }
		this.broadcast()
	}

	async resumeTracking() {
		const [activeTab] = await chrome.tabs.query({
			active: true,
			currentWindow: true,
		})

		console.log("Resume tracking, active tab:", activeTab)

		if (activeTab?.id && activeTab?.url) {
			await this.startTracking(activeTab.id, activeTab.url)

			if (!isValidURL(activeTab.url)) {
				console.log("Current tab is not trackable, waiting for navigation")
				tracker.activeTab = {
					tabId: activeTab.id,
					url: null,
					domain: null,
					since: null,
				}
				this.broadcast()
			}
		} else {
			console.log("No active tab found, clearing state")
			tracker.activeTab = { tabId: null, url: null, domain: null, since: null }
			this.broadcast()
		}
	}
}

export const tracker = new Tracker()
