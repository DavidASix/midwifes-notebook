# Route-backed bottom sheets

Use a bottom sheet for a draggable screen that leaves its origin visible. The Expo Router route owns navigation and submission. Gorhom owns the backdrop, pan gesture, scrolling and animation. The [add-client route](../apps/mobile/app/(app)/clients/new.tsx) shows how to compose a reusable form inside `SlideUpScreen`.

## Dismissal

Use `useSlideUpScreen` and pass its controller to `SlideUpScreen`. Supply `shouldConfirmDismiss` and feature-specific confirmation copy for dirty forms. Cancel calls `sheet.requestDismiss`. After a successful save, call `sheet.dismiss()`.

The controller guards backdrop presses, pull-down and navigation removal. For a dirty pull-down it restores the sheet before prompting. Once dismissal is approved, Gorhom animates closed and its `onClose` callback pops the route or replays the original navigation action. Calling `router.back()` independently can unmount the sheet early or bypass confirmation. Keep native stack dismissal gestures disabled.

## Forms and tests

Use Gorhom scrollables inside the sheet. For text inputs, use `BottomSheetKeyboardAwareScrollView` with on-drag keyboard dismissal and handled taps. Keep fixed actions after the scroll view. The shared surface handles safe-area insets and keyboard behavior. Keep the app-level gesture and keyboard providers around navigation.

In Jest, the Gorhom mock's imperative `close()` must invoke `onClose` so tests exercise route removal. Keyboard-aware forms also use the keyboard-controller Jest mock and an identity wrapper for Reanimated's `createAnimatedComponent`. Cover dirty-state handling and persistence before dismissal in feature tests. See the [controller tests](../apps/mobile/src/hooks/__tests__/useSlideUpScreen.test.ts) for dismissal ordering.
