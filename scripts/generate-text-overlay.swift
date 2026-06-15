import AppKit
import Foundation

guard CommandLine.arguments.count >= 4 else {
    fputs("usage: generate-text-overlay.swift OUT TEXT KIND\n", stderr)
    exit(2)
}

let output = CommandLine.arguments[1]
let text = CommandLine.arguments[2]
let kind = CommandLine.arguments[3]
let size = kind == "watermark" ? NSSize(width: 620, height: 100) : NSSize(width: 980, height: 190)
let image = NSImage(size: size)
image.lockFocus()
NSColor.clear.setFill()
NSRect(origin: .zero, size: size).fill()

let box = NSBezierPath(
    roundedRect: NSRect(x: 12, y: 12, width: size.width - 24, height: size.height - 24),
    xRadius: kind == "watermark" ? 18 : 28,
    yRadius: kind == "watermark" ? 18 : 28
)
(kind == "watermark"
    ? NSColor(calibratedWhite: 0.04, alpha: 0.58)
    : NSColor(calibratedWhite: 0.02, alpha: 0.78)).setFill()
box.fill()

let style = NSMutableParagraphStyle()
style.alignment = .center
let attributes: [NSAttributedString.Key: Any] = [
    .font: NSFont.systemFont(
        ofSize: kind == "watermark" ? 34 : 42,
        weight: kind == "watermark" ? .medium : .semibold
    ),
    .foregroundColor: NSColor(
        calibratedWhite: 0.96,
        alpha: kind == "watermark" ? 0.70 : 1.0
    ),
    .paragraphStyle: style,
]
let attributed = NSAttributedString(string: text, attributes: attributes)
let bounds = attributed.boundingRect(
    with: NSSize(width: size.width - 70, height: size.height - 30),
    options: [.usesLineFragmentOrigin, .usesFontLeading]
)
let rect = NSRect(
    x: 35,
    y: (size.height - bounds.height) / 2 - 2,
    width: size.width - 70,
    height: bounds.height + 8
)
attributed.draw(in: rect)
image.unlockFocus()

guard let tiff = image.tiffRepresentation,
      let bitmap = NSBitmapImageRep(data: tiff),
      let png = bitmap.representation(using: .png, properties: [:]) else {
    fputs("failed to create PNG\n", stderr)
    exit(1)
}
try png.write(to: URL(fileURLWithPath: output))
