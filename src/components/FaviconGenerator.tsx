"use client"

import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"

declare const JSZip: new () => {
	file: (name: string, blob: Blob) => void
	generateAsync: (opts: { type: string }) => Promise<Blob>
}

interface OutputItem {
	name: string
	size: number
	type: "png" | "svg" | "ico"
	label: string
}

const outputs: OutputItem[] = [
	{ name: "web-app-manifest-192x192.png", size: 192, type: "png", label: "PWA 192×192" },
	{ name: "web-app-manifest-512x512.png", size: 512, type: "png", label: "PWA 512×512" },
	{ name: "apple-icon.png", size: 180, type: "png", label: "Apple Touch 180×180" },
	{ name: "icon.png", size: 96, type: "png", label: "Icon 96×96" },
	{ name: "icon.svg", size: 256, type: "svg", label: "SVG Vector" },
	{ name: "favicon.ico", size: 48, type: "ico", label: "Favicon ICO 48×48" },
]

async function generateRaster(src: string, size: number, type: "png" | "ico"): Promise<Blob> {
	const img = new Image()
	img.src = src
	await img.decode()

	const canvas = document.createElement("canvas")
	canvas.width = size
	canvas.height = size

	const ctx = canvas.getContext("2d")!
	ctx.clearRect(0, 0, size, size)
	ctx.drawImage(img, 0, 0, size, size)

	const mime = type === "ico" ? "image/x-icon" : "image/png"
	return new Promise((resolve) => {
		canvas.toBlob((blob) => resolve(blob!), mime)
	})
}

async function generateSVG(file: File, size: number): Promise<Blob> {
	const originalText = await file.text()
	const viewBoxMatch = originalText.match(/viewBox="([^"]+)"/i)
	const viewBox = viewBoxMatch ? viewBoxMatch[1] : "0 0 512 512"

	const innerSVG = originalText
		.replace(/<svg[^>]*>/i, "")
		.replace(/<\/svg>/i, "")

	const resizedSVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">${innerSVG}</svg>`

	return new Blob([resizedSVG], { type: "image/svg+xml" })
}

type State = "idle" | "generating" | "done"

export default function FaviconGenerator() {
	const fileInputRef = useRef<HTMLInputElement>(null)
	const [file, setFile] = useState<File | null>(null)
	const [preview, setPreview] = useState<string | null>(null)
	const [state, setState] = useState<State>("idle")
	const [progress, setProgress] = useState(0)
	const [zipURL, setZipURL] = useState<string | null>(null)
	const [completedItems, setCompletedItems] = useState<string[]>([])

	function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
		const selected = e.target.files?.[0] ?? null
		setFile(selected)
		setZipURL(null)
		setState("idle")
		setCompletedItems([])

		if (selected) {
			const url = URL.createObjectURL(selected)
			setPreview(url)
		} else {
			setPreview(null)
		}
	}

	function handleDrop(e: React.DragEvent<HTMLDivElement>) {
		e.preventDefault()
		const dropped = e.dataTransfer.files?.[0] ?? null
		if (dropped && (dropped.type === "image/png" || dropped.type === "image/svg+xml")) {
			setFile(dropped)
			setZipURL(null)
			setState("idle")
			setCompletedItems([])
			setPreview(URL.createObjectURL(dropped))
		}
	}

	async function handleGenerate() {
		if (!file) return

		setState("generating")
		setProgress(0)
		setCompletedItems([])
		setZipURL(null)

		const zip = new JSZip()
		const fileURL = URL.createObjectURL(file)
		const total = outputs.length

		for (let i = 0; i < outputs.length; i++) {
			const item = outputs[i]
			let blob: Blob

			if (item.type === "svg") {
				blob = await generateSVG(file, item.size)
			} else {
				blob = await generateRaster(fileURL, item.size, item.type)
			}

			zip.file(item.name, blob)
			setCompletedItems((prev) => [...prev, item.name])
			setProgress(Math.round(((i + 1) / total) * 100))
		}

		const zipBlob = await zip.generateAsync({ type: "blob" })
		const url = URL.createObjectURL(zipBlob)
		setZipURL(url)
		setState("done")
	}

	return (
		<div className="min-h-screen bg-background flex items-center justify-center p-6">
			<div className="w-full max-w-lg space-y-4">
				{/* Header */}
				<div className="text-center space-y-1 mb-6">
					<h1 className="text-3xl font-bold tracking-tight text-foreground">
						App Icon Generator
					</h1>
					<p className="text-muted-foreground text-sm">
						Upload a PNG or SVG and get all your icons in one click
					</p>
				</div>

				{/* Upload Card */}
				<Card className="border-border/50">
					<CardHeader className="pb-3">
						<CardTitle className="text-base">Source Image</CardTitle>
						<CardDescription>PNG or SVG recommended — min 512×512px for best quality</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						{/* Drop Zone */}
						<div
							onDrop={handleDrop}
							onDragOver={(e) => e.preventDefault()}
							onClick={() => fileInputRef.current?.click()}
							className="border-2 border-dashed border-border/60 hover:border-primary/50 rounded-xl p-8 text-center cursor-pointer transition-colors group"
						>
							{preview ? (
								<div className="flex flex-col items-center gap-3">
									<div className="w-20 h-20 rounded-xl overflow-hidden border border-border/50 shadow-lg">
										{/* eslint-disable-next-line @next/next/no-img-element */}
										<img src={preview} alt="Preview" className="w-full h-full object-contain bg-muted" />
									</div>
									<div className="space-y-0.5">
										<p className="text-sm font-medium text-foreground truncate max-w-xs">{file?.name}</p>
										<p className="text-xs text-muted-foreground">Click to change file</p>
									</div>
								</div>
							) : (
								<div className="flex flex-col items-center gap-2 text-muted-foreground group-hover:text-foreground transition-colors">
									<div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
										<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
										</svg>
									</div>
									<div>
										<p className="text-sm font-medium">Drop your image here</p>
										<p className="text-xs">or click to browse</p>
									</div>
								</div>
							)}
						</div>

						<input
							ref={fileInputRef}
							type="file"
							accept=".png,.svg,image/png,image/svg+xml"
							className="hidden"
							onChange={handleFileChange}
						/>
					</CardContent>
				</Card>

				{/* Output Files Card */}
				<Card className="border-border/50">
					<CardHeader className="pb-3">
						<CardTitle className="text-base">Output Files</CardTitle>
						<CardDescription>6 files will be generated and bundled into a ZIP</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="grid grid-cols-2 gap-2">
							{outputs.map((item) => {
								const isDone = completedItems.includes(item.name)
								return (
									<div
										key={item.name}
										className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition-colors ${
											isDone
												? "border-primary/30 bg-primary/5 text-foreground"
												: "border-border/40 bg-muted/30 text-muted-foreground"
										}`}
									>
										<div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isDone ? "bg-primary" : "bg-border"}`} />
										<span className="truncate">{item.label}</span>
										<Badge
											variant="secondary"
											className="ml-auto text-[10px] px-1.5 py-0 h-4 flex-shrink-0"
										>
											{item.type.toUpperCase()}
										</Badge>
									</div>
								)
							})}
						</div>
					</CardContent>
				</Card>

				{/* Progress */}
				{state === "generating" && (
					<div className="space-y-2 px-1">
						<div className="flex justify-between text-xs text-muted-foreground">
							<span>Generating icons…</span>
							<span>{progress}%</span>
						</div>
						<Progress value={progress} className="h-1.5" />
					</div>
				)}

				{/* Actions */}
				<div className="space-y-2">
					<Button
						className="w-full"
						size="lg"
						onClick={handleGenerate}
						disabled={!file || state === "generating"}
					>
						{state === "generating" ? (
							<span className="flex items-center gap-2">
								<svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
									<circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
									<path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
								</svg>
								Generating…
							</span>
						) : (
							"Generate Icons"
						)}
					</Button>

					{state === "done" && zipURL && (
						<a href={zipURL} download="icons.zip" className="block">
							<Button
								variant="secondary"
								size="lg"
								className="w-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 hover:text-emerald-300"
							>
								<svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
								</svg>
								Download icons.zip
							</Button>
						</a>
					)}
				</div>
			</div>
		</div>
	)
}
