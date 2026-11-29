import AppKit
import NoteEditorKit
import SwiftUI

/// The Insert menu, as Pages holds one: a picture from a file or the screen, a text box typed in
/// place (#264, #509) and a shape drawn by a drag on the page (#350).
struct InsertCommands: View {
    @FocusedValue(\.pageViewer) private var viewer: PageViewer?
    @FocusedValue(\.noteEditor) private var editor
    @FocusedValue(\.pageNavigator) private var navigator

    var body: some View {
        let page = navigator?.wrappedValue.index
        let ready = editor?.canEdit == true && page != nil
        Group {
            Button(Copy.insertPictureEllipsis) {
                guard let editor, let viewer, let page else { return }
                InsertActions.choosePicture(editor: editor, viewer: viewer, page: page)
            }
            .keyboardShortcut("i", modifiers: [.command, .shift])
            Button(Copy.insertScreenshot) {
                guard let editor, let viewer, let page else { return }
                InsertActions.screenshot(editor: editor, viewer: viewer, page: page)
            }
            Divider()
            Button(Copy.insertTextBox) {
                guard let editor, let page else { return }
                viewer?.startText(page: page, editor: editor)
            }
            .keyboardShortcut("t", modifiers: [.command, .option])
            Menu(Copy.insertShape) {
                ForEach(ShapeKind.allCases, id: \.self) { kind in
                    Button(Copy.shapeName(kind), systemImage: kind.symbol) {
                        viewer?.layout = .scroll
                        viewer?.shapeTool = kind
                    }
                }
            }
        }
        .disabled(!ready)
        .help(editor == nil ? Copy.editOnlyFromTablet : "")
    }
}

/// Edit › Edit Text Box: the one selected text box, made on the tablet or on the Mac, opened in
/// place with its text and font size (#264, #509); a double-click on a text box opens it too.
struct EditTextBoxCommand: View {
    @FocusedValue(\.pageViewer) private var viewer: PageViewer?
    @FocusedValue(\.noteEditor) private var editor
    @FocusedValue(\.pageImages) private var pages

    var body: some View {
        // The selection's own page: a text box opens wherever it is selected.
        let selected = pages.flatMap { pages in viewer.flatMap { $0.selected(in: pages, on: $0.selection.page) } }
        let textBox = selected.flatMap { editor?.textDraft($0.items, page: $0.page) }
        Button(Copy.editTextBox) { viewer?.textDraft = textBox }
            .disabled(textBox == nil)
            .help(textBox == nil ? Copy.editTextBoxHelp : "")
    }
}

extension ShapeKind {
    /// The shape's symbol in Insert › Shape and its hint bar.
    var symbol: String {
        switch self {
        case .line: "line.diagonal"
        case .arrow: "arrow.up.right"
        case .rectangle: "rectangle"
        case .roundedRectangle: "app"
        case .ellipse: "oval"
        case .triangle: "triangle"
        case .diamond: "diamond"
        }
    }
}

extension View {
    /// Return puts the shape Insert › Shape waits with in the middle of `page`, with no drag (#350).
    func shapeReturn(viewer: PageViewer, editor: NoteEditor?, page index: Int?) -> some View {
        onKeyPress(.return) {
            guard let kind = viewer.shapeTool, let editor, editor.canEdit, let index else { return .ignored }
            let size = editor.pageSize(index)
            let page = CGSize(width: size.width, height: size.height)
            editor.insertShape(
                page: index,
                shape: ShapeDrawing.shape(kind, centredOn: CGPoint(x: page.width / 2, y: page.height / 2), page: page))
            viewer.shapeTool = nil
            return .handled
        }
    }
}

/// The steps that bring a picture or a text into an insert (#264).
enum InsertActions {
    /// The system's screenshot tool: `-i` lets the person pick the part of the screen.
    static let screenshotTool = URL(filePath: "/usr/sbin/screencapture")

    /// File chooser: a PNG, a JPEG or a PDF's first page.
    static func choosePicture(editor: NoteEditor, viewer: PageViewer, page: Int) {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = PictureImport.types
        panel.allowsMultipleSelection = false
        guard panel.runModal() == .OK, let url = panel.url else { return }
        request(editor: editor, viewer: viewer, page: page, centre: nil) { try PictureImport.image(at: url) }
    }

    /// The system's interactive screenshot of a part of the screen, as Insert › Screenshot.
    static func screenshot(editor: NoteEditor, viewer: PageViewer, page: Int) {
        let file = FileManager.default.temporaryDirectory.appending(path: "screenshot-\(UUID().uuidString).png")
        let process = Process()
        process.executableURL = screenshotTool
        process.arguments = ["-i", file.path(percentEncoded: false)]
        process.terminationHandler = { _ in
            Task { @MainActor in
                defer { try? FileManager.default.removeItem(at: file) }
                // Escape in the screenshot leaves no file: nothing to insert.
                guard FileManager.default.fileExists(atPath: file.path(percentEncoded: false)) else { return }
                request(editor: editor, viewer: viewer, page: page, centre: nil) { try PictureImport.image(at: file) }
            }
        }
        do {
            try process.run()
        } catch {
            editor.refusal = Copy.cannotInsert(error.localizedDescription)
        }
    }

    /// Paste: elements cut or copied in this app land again as elements, centred on `pointer`
    /// when there is one (#327); else an image is placed on the page there, or in its middle, to
    /// size in place (#511), and text becomes a text box with its plain text and line breaks.
    /// Returns whether the pasteboard held any.
    @discardableResult
    static func paste(
        _ pasteboard: NSPasteboard, editor: NoteEditor, viewer: PageViewer, page: Int, pointer: CGPoint? = nil
    ) -> Bool {
        if let clipping = ElementPasteboard.clipping(on: pasteboard) {
            do {
                return try editor.paste(clipping, page: page, at: pointer)
            } catch let refusal as PasteRefusal {
                editor.refusal = Copy.refusal(refusal)
                return false
            } catch {
                editor.refusal = Copy.cannotInsert(error.localizedDescription)
                return false
            }
        }
        if let image = PictureImport.image(on: pasteboard) {
            request(editor: editor, viewer: viewer, page: page, centre: pointer) { image }
            return true
        }
        guard let text = TextPreview.plain(from: pasteboard), !text.isEmpty else { return false }
        return editor.pasteText(text, page: page)
    }

    /// Converts the picture `read` gives and places it on `page` around `centre`, in page pixels,
    /// or in the page's middle, to size in place before it is sent (#511).
    static func request(
        editor: NoteEditor, viewer: PageViewer, page: Int, centre: CGPoint?, read: () throws -> CGImage
    ) {
        do {
            let picture = try PictureImport.make(try read(), folder: try editor.pictureFolder())
            viewer.placePicture(picture, page: page, centre: centre, editor: editor)
        } catch {
            editor.refusal = Copy.cannotInsert(String(describing: error))
        }
    }
}

extension NoteEditor {
    /// A pasted text becomes a text box in the middle of `page`, at once (#264).
    func pasteText(_ text: String, page: Int) -> Bool {
        let size = pageSize(page)
        let lines = TextPreview.lines(
            text, width: Int((Double(size.width) * TextBoxPlacement.widthShare).rounded()),
            fontSize: TextBoxSizes.defaultSize)
        let box = TextBoxPlacement.box(
            lines: lines, fontSize: TextBoxSizes.defaultSize,
            centredOn: CGPoint(x: size.width / 2, y: size.height / 2),
            page: CGSize(width: size.width, height: size.height))
        return insertText(page: page, text: text, rect: box, fontSize: TextBoxSizes.defaultSize)
    }
}
