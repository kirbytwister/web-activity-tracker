import { normalizeUrl } from "./tracker"

type DomainData = {
	totalMs: number
	urls: {
		[url: string]: number
	}
}

type TrackData = {
	[domain: string]: DomainData
}

const TRACK_KEY = "track_data:"

const dayKey = (date = new Date()) =>
	TRACK_KEY + date.toISOString().slice(0, 10) // YYYY-MM-DD

class Storage {
	async getSingleItem<T>(key: string): Promise<T | null> {
		const result = await chrome.storage.local.get(key)
		return Object.entries(result).length > 0 ? (result[key] as T) : null
	}

	async getItems<T>(keys: string[]): Promise<Record<string, T | null>> {
		const result = await chrome.storage.local.get(keys)
		return Object.entries(result).length > 0
			? (result as Record<string, T | null>)
			: {}
	}

	async setItems(items: Record<string, unknown>) {
		await chrome.storage.local.set(items)
	}
}

export const storage = new Storage()

export const upsertTrackData = async (
	url: string,
	ms: number,
	at = Date.now(),
) => {
	console.log("Commiting track data for", url)

	if (!url || ms <= 0) return

	const parsedUrl = URL.canParse(url) ? new URL(url) : null
	if (!parsedUrl) return

	console.log("Parsed URL:", parsedUrl)

	const { domain, path } = normalizeUrl(parsedUrl)

	const key = dayKey(new Date(at))

	const root = (await storage.getSingleItem<TrackData>(key)) ?? {}
	const domainData: DomainData = root[domain] ?? { totalMs: 0, urls: {} }

	domainData.totalMs += ms
	domainData.urls[path] = (domainData.urls[path] ?? 0) + ms

	root[domain] = domainData
	await storage.setItems({ [key]: root })
}
