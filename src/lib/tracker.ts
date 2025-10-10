import { isValidURL } from "@/background"
import { upsertTrackData } from "./storage"

export const normalizeUrl = (url: URL) => {
	return {
		domain: url.hostname.replace(/^www\./, ""),
		path: `${url.origin}${url.pathname}`,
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
		if (tracker.paused || !url || !isValidURL(url)) {
			return
		}

		const { domain, path } = normalizeUrl(new URL(url))

		// Don't track if domain is null/invalid (like chrome:// URLs)
		if (!domain) {
			console.log("No valid domain found, clearing tracking")
			await this.commitTrackData()
			tracker.activeTab = { tabId: null, url: null, domain: null, since: null }
			this.broadcast()
			return
		}
		await this.commitTrackData()
		tracker.activeTab = {
			tabId,
			url: path,
			domain,
			since: Date.now(),
		}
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
		const data = await chrome.storage.local.get("track_data")
		console.log("Track data:", data)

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

	private async commitTrackData() {
		const active = this.activeTab
		if (!active.url || !active.since || this.paused) return
		const duration = Date.now() - active.since
		if (duration > 0) {
			await upsertTrackData(active.url, duration)
		}
	}
}

export const tracker = new Tracker()
