import Toast from "react-native-toast-message";

type ToastMessage = {
  title: string;
  message?: string;
  onPress?: () => void;
};

/** Passes the message and optional card action to the app-wide toast presenter. */
function showToast(type: "success" | "error" | "info", toast: ToastMessage) {
  Toast.show({
    type,
    text1: toast.title,
    text2: toast.message,
    props: { onPress: toast.onPress },
  });
}

/**
 * Confirms a successful operation.
 * @param onPress Optional action that runs when a tap dismisses the toast.
 */
export function showSuccessToast(
  title: string,
  message?: string,
  onPress?: () => void,
) {
  showToast("success", { title, message, onPress });
}

/**
 * Reports a failed operation.
 * @param onPress Optional action that runs when a tap dismisses the toast.
 */
export function showErrorToast(
  title: string,
  message?: string,
  onPress?: () => void,
) {
  showToast("error", { title, message, onPress });
}

/**
 * Shows contextual guidance.
 * @param onPress Optional action that runs when a tap dismisses the toast.
 */
export function showInfoToast(
  title: string,
  message?: string,
  onPress?: () => void,
) {
  showToast("info", { title, message, onPress });
}
