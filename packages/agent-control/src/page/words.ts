// The words that make a press or a form "consequential" (the person is asked first), and "none" (reading only).
// Matched against a control's label, whole words, lower case. An app can override with data-agent-effect="none|modifies|consequential".
export const CONSEQUENTIAL_WORDS: string[] = ["delete", "remove", "send", "submit", "pay", "buy", "order", "publish", "post", "discard", "erase", "clear", "destroy", "drop", "reset", "transfer", "checkout", "unsubscribe", "cancel account", "sign out", "log out", "logout"]
