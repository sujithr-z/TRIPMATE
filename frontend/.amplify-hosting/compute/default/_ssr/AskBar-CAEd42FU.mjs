import { i as __toESM } from "../_runtime.mjs";
import { n as require_react, t as require_jsx_runtime } from "../_libs/react.mjs";
import { r as Mic } from "../_libs/lucide-react.mjs";
import { t as SendHorizontal } from "../_libs/lucide-react9.mjs";
import { i as cn } from "./Mascot-CfbPtPRe.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/AskBar-CAEd42FU.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function getCtor() {
	const w = window;
	return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}
/** Voice typing with the browser's own speech recognition, where the browser has it. */
function useSpeechInput(onText) {
	const [supported, setSupported] = (0, import_react.useState)(false);
	const [listening, setListening] = (0, import_react.useState)(false);
	const rec = (0, import_react.useRef)(null);
	const cb = (0, import_react.useRef)(onText);
	cb.current = onText;
	(0, import_react.useEffect)(() => {
		setSupported(getCtor() !== void 0);
		return () => rec.current?.stop();
	}, []);
	return {
		supported,
		listening,
		toggle: (0, import_react.useCallback)(() => {
			if (rec.current) {
				rec.current.stop();
				return;
			}
			const Ctor = getCtor();
			if (!Ctor) return;
			const r = new Ctor();
			r.lang = navigator.language || "en-US";
			r.interimResults = true;
			r.continuous = false;
			r.onresult = (e) => {
				let text = "";
				for (let i = 0; i < e.results.length; i++) text += e.results[i]?.[0]?.transcript ?? "";
				cb.current(text);
			};
			const done = () => {
				rec.current = null;
				setListening(false);
			};
			r.onend = done;
			r.onerror = done;
			rec.current = r;
			setListening(true);
			try {
				r.start();
			} catch {
				done();
			}
		}, [])
	};
}
/** The message box: type or speak, then send. */
function AskBar({ onSend, onActivity, disabled = false, placeholder = "Ask anything…", size = "md", className }) {
	const [text, setText] = (0, import_react.useState)("");
	const speech = useSpeechInput(setText);
	const lg = size === "lg";
	const report = (0, import_react.useRef)(onActivity);
	report.current = onActivity;
	(0, import_react.useEffect)(() => {
		report.current?.(speech.listening ? "listening" : text.trim() ? "typing" : "idle");
	}, [speech.listening, text]);
	const submit = (e) => {
		e.preventDefault();
		const value = text.trim();
		if (!value || disabled) return;
		onSend(value);
		setText("");
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
		onSubmit: submit,
		className: cn("flex items-center gap-2", className),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: cn("flex min-w-0 flex-1 items-center rounded-full border border-border bg-card shadow-soft focus-within:ring-3 focus-within:ring-ring/40", lg ? "h-14 pl-6 pr-1.5" : "h-12 pl-4 pr-1"),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				value: text,
				onChange: (e) => setText(e.target.value),
				maxLength: 500,
				placeholder: speech.listening ? "Listening…" : placeholder,
				"aria-label": "Message TripMate",
				className: cn("min-w-0 flex-1 bg-transparent text-foreground outline-hidden placeholder:text-muted-foreground", lg ? "text-base" : "text-sm")
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "submit",
				disabled: disabled || !text.trim(),
				"aria-label": "Send",
				className: cn("grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100", lg ? "size-11" : "size-10"),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SendHorizontal, {
					className: "size-4.5",
					"aria-hidden": "true"
				})
			})]
		}), speech.supported && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			onClick: speech.toggle,
			"aria-label": speech.listening ? "Stop listening" : "Speak your request",
			"aria-pressed": speech.listening,
			className: cn("grid shrink-0 place-items-center rounded-full text-primary-foreground shadow-soft transition-colors", lg ? "size-14" : "size-12", speech.listening ? "animate-pulse bg-accent" : "bg-primary hover:bg-primary/90"),
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, {
				className: "size-5",
				"aria-hidden": "true"
			})
		})]
	});
}
//#endregion
export { AskBar as t };
