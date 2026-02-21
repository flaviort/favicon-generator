import FaviconGenerator from "@/components/FaviconGenerator"
import Script from "next/script"

export default function Home() {
	return (
		<>
			<Script
				src="https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"
				strategy="beforeInteractive"
			/>
			<FaviconGenerator />
		</>
	)
}
