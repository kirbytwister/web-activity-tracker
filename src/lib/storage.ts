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
