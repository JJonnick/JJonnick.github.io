import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import { eventElement } from "./event-element.ts";

test("returns the target element, and null for the document or window", () => {
    const window = new Window();
    window.document.body.innerHTML = "<button>Go</button>";
    const button = window.document.querySelector("button");
    const targets: unknown[] = [];
    const record = (event: Event) => targets.push(eventElement(event));
    window.document.addEventListener("ping", record as never);
    window.addEventListener("ping", record as never);

    button?.dispatchEvent(new window.Event("ping", { bubbles: true }));
    window.document.dispatchEvent(new window.Event("ping"));
    window.dispatchEvent(new window.Event("ping"));

    assert.deepEqual(targets, [button, button, null, null]);
});
