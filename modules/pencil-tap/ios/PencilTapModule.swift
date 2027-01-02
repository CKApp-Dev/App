import ExpoModulesCore
import UIKit

public final class PencilTapModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PencilTap")

    View(PencilTapView.self) {
      Events("onPencilTap")
    }
  }
}

/// Reports a double-tap on the side of an Apple Pencil while it is on screen.
/// The tap is not a touch, so a web page inside never hears of it.
final class PencilTapView: ExpoView, UIPencilInteractionDelegate {
  let onPencilTap = EventDispatcher()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    let interaction = UIPencilInteraction()
    interaction.delegate = self
    addInteraction(interaction)
  }

  // iOS 17.5 has a newer method with the pencil's position. This one is still
  // called there as long as the newer one is missing, and covers iOS 16 too.
  func pencilInteractionDidTap(_ interaction: UIPencilInteraction) {
    // In Settings the user may turn double-tap off, or have it run a shortcut.
    let action = UIPencilInteraction.preferredTapAction
    if action == .ignore { return }
    if #available(iOS 17.5, *), action == .runSystemShortcut { return }
    onPencilTap()
  }
}
