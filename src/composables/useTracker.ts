import { computed, onBeforeUnmount, onMounted, ref } from "vue"

type ActiveTab = {
	tabId: number | null
	url: string | null
	domain: string | null
	since: number | null
}
type TrackerState = { paused: boolean; activeTab: ActiveTab }

export const useTracker = () => {
	const connected = ref(false)
	const paused = ref(false)
	const active = ref<ActiveTab>({
		tabId: null,
		url: null,
		domain: null,
		since: null,
	})
	let port: chrome.runtime.Port | null = null

	const domain = computed(() => active.value.domain ?? "—")

	const connect = () => {
		console.log("Connecting...")
		if (port) return
		port = chrome.runtime.connect({ name: "ui" })
		connected.value = true

		port.onMessage.addListener((msg) => {
			if (msg?.type === "STATE") {
				const s = msg.payload as TrackerState

				paused.value = s.paused
				active.value = s.activeTab
			}
		})

		port.postMessage({ type: "CMD_GET_STATE" })
	}

	const disconnect = () => {
		try {
			port?.disconnect()
		} catch {}
		port = null
		connected.value = false
	}

	const pause = () => port?.postMessage({ type: "CMD_PAUSE" })
	const resume = () => port?.postMessage({ type: "CMD_RESUME" })
	const toggle = () => port?.postMessage({ type: "CMD_TOGGLE" })

	onMounted(() => connect())
	onBeforeUnmount(() => disconnect())

	return { connected, paused, active, domain, pause, resume, toggle }
}
