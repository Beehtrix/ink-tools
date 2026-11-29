import AppKit
import CoreGraphics
import Foundation
import ImageIO
import NoteEditorKit
import NoteFormat
import SwiftUI

/// Cut, Copy and Paste of a selection's elements across pages and notes (#327): a cut or a copy
/// puts the elements on the pasteboard as our own type, beside the PNG and the recognised text
/// other apps read (#323); a paste inserts them again as new elements through the write path,
/// drawn at once.
extension NoteEditor {
    /// The elements `records` of `page` as a clipping, read from the Mac's copy; nil when the
    /// note cannot be edited, nothing is named, or an element cannot be copied as it is: a stroke
    /// whose pen colour is not one of the pen tones.
    /// shortcut: the Mac's copy, not where an edit still on its way puts the elements; a copy
    /// made while a move is on its way pastes the elements where they were before it.
    func clipping(records: Set<Int>, page: Int) -> ElementClipping? {
        guard canEdit, !records.isEmpty else { return nil }
        let elements = ((try? base.elements(page: page)) ?? []).filter { records.contains($0.record) }
        let copied: [ClipElement] = elements.compactMap { element in
            switch element.content {
            case .stroke(let penColor, let thickness):
                PenTone(rawValue: penColor).map { .stroke(points: element.points, penColor: $0, thickness: thickness) }
            case .textBox(let text, let fontSize):
                .textBox(text: text, frame: EditRect(element.bounds), fontSize: Int(fontSize.rounded()))
            case .picture(let png):
                .picture(png: png, frame: EditRect(element.bounds))
            }
        }
        guard copied.count == records.count else { return nil }
        return ElementClipping(copied, from: ElementClipping.Source(note: tabletPath, page: page))
    }

    /// Pastes `clipping` on `page`: its centre at `pointer` (page pixels), or where it was when
    /// there is none, kept on the page; each picture written in `pictureFolder` for inkctl to
    /// copy. Drawn at once, sent in the background; Undo is the backup kept before the send.
    @discardableResult
    func paste(_ clipping: ElementClipping, page: Int, at pointer: CGPoint?) throws -> Bool {
        let size = pageSize(page)
        guard canEdit, !pictureOnItsWay(page),
            let placed = clipping.placed(at: pointer, width: size.width, height: size.height),
            case .insertElements(let elements) = try ElementClipping.change(
                inserting: placed, picturesIn: try pictureFolder())
        else { return false }
        return insert(.pasteElements(page: page, elements: elements), image: ClipDrawing.image(of: elements))
    }
}

/// The picture of pasted elements while they are on their way (#327): as the tablet draws them,
/// each stroke in its pen tone and width, each text box in Helvetica at its inset, each picture in
/// its greys, see-through elsewhere.
nonisolated enum ClipDrawing {
    /// The box the picture covers, in page pixels: every element's box, grown by half the widest
    /// stroke so its ink is not cut.
    static func frame(of elements: [HelperElement]) -> EditRect? {
        guard let first = elements.first else { return nil }
        let box = elements.dropFirst().reduce(first.box) { $0.union($1.box) }
        let grow = Int((elements.map(width).max() ?? 0).rounded(.up))
        return EditRect(left: box.left - grow, top: box.top - grow, right: box.right + grow, bottom: box.bottom + grow)
    }

    /// A stroke's or a shape's line width in page pixels; zero for a box.
    private static func width(_ element: HelperElement) -> Double {
        switch element {
        case .stroke(_, _, let thickness): Double(thickness) / Self.hundredths
        case .geometry(_, _, let penWidth): Double(penWidth) / Self.hundredths
        case .text, .picture: 0
        }
    }

    /// A stroke's thickness and a shape's width count hundredths of a pixel.
    private static let hundredths = 100.0

    static func image(of elements: [HelperElement]) -> CGImage? {
        guard let frame = frame(of: elements), frame.right > frame.left, frame.bottom > frame.top,
            let context = CGContext(
                data: nil, width: frame.right - frame.left, height: frame.bottom - frame.top, bitsPerComponent: 8,
                bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        else { return nil }
        // Page pixels run down; the bitmap's rows run up.
        context.translateBy(x: 0, y: CGFloat(frame.bottom - frame.top))
        context.scaleBy(x: 1, y: -1)
        context.translateBy(x: CGFloat(-frame.left), y: CGFloat(-frame.top))
        context.setLineCap(.round)
        context.setLineJoin(.round)
        for element in elements {
            switch element {
            case .stroke(let points, let penColor, _):
                context.addLines(between: points)
                context.setStrokeColor(CGColor(gray: CGFloat(penColor.rawValue) / 255, alpha: 1))
                context.setLineWidth(width(element))
                context.strokePath()
            case .geometry(let shape, let penColor, _):
                context.addPath(ShapeDrawing.path(shape))
                context.setStrokeColor(CGColor(gray: CGFloat(penColor.rawValue) / 255, alpha: 1))
                context.setLineWidth(width(element))
                context.strokePath()
            case .text(let text, let rect, let fontSize):
                TextPreview.draw(text, fontSize: Double(fontSize), in: rect.rect, on: context)
            case .picture(let file, let rect):
                guard let source = CGImageSourceCreateWithURL(URL(filePath: file) as CFURL, nil),
                    let picture = CGImageSourceCreateImageAtIndex(source, 0, nil)
                else { continue }
                let box = rect.rect
                context.saveGState()
                context.translateBy(x: box.minX, y: box.maxY)
                context.scaleBy(x: 1, y: -1)
                context.draw(picture, in: CGRect(origin: .zero, size: box.size))
                context.restoreGState()
            }
        }
        return context.makeImage()
    }
}

/// Our own pasteboard type beside what other apps read (#327).
enum ElementPasteboard {
    static let type = NSPasteboard.PasteboardType(ElementClipping.pasteboardType)

    /// `provider` with `clipping` added as our own type.
    static func adding(_ clipping: ElementClipping, to provider: NSItemProvider) -> NSItemProvider {
        let data = try? clipping.data()
        provider.registerDataRepresentation(forTypeIdentifier: ElementClipping.pasteboardType, visibility: .all) {
            done in
            done(data, data == nil ? CocoaError(.coderInvalidValue) : nil)
            return nil
        }
        return provider
    }

    /// The clipping `pasteboard` holds; nil when it holds none, or what it holds cannot be read.
    static func clipping(on pasteboard: NSPasteboard) -> ElementClipping? {
        pasteboard.data(forType: type).flatMap { try? ElementClipping(data: $0) }
    }

    /// Edit › Add to Clipboard: `clipping` gathered after the one `pasteboard` holds, as the
    /// tablet's Collection gathers lassoed pieces (#249), so one paste lands them together.
    static func gather(_ clipping: ElementClipping, on pasteboard: NSPasteboard) {
        let gathered = Self.clipping(on: pasteboard)?.gathering(clipping) ?? clipping
        guard let data = try? gathered.data() else { return }
        pasteboard.clearContents()
        pasteboard.setData(data, forType: type)
    }
}

/// Edit › Add to Clipboard: the selection's elements gathered after those already copied, so one
/// paste lands them together, as the tablet's Collection gathers lassoed pieces (#327, #249).
struct GatherCommand: View {
    @FocusedValue(\.pageViewer) private var viewer: PageViewer?
    @FocusedValue(\.noteEditor) private var editor
    @FocusedValue(\.pageImages) private var pages

    var body: some View {
        let selected = pages.flatMap { pages in viewer.flatMap { $0.selected(in: pages, on: $0.selection.page) } }
        let clipping = selected.flatMap { editor?.clipping(records: Set($0.items.map(\.record)), page: $0.page) }
        Button(Copy.addToClipboard) {
            if let clipping { ElementPasteboard.gather(clipping, on: .general) }
        }
        .keyboardShortcut("c", modifiers: [.command, .shift])
        .disabled(clipping == nil)
        .help(clipping == nil ? Copy.addToClipboardHelp : "")
    }
}
