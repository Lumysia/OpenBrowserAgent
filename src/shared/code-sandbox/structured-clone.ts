export const STRUCTURED_CLONE_SOURCE = `(function () {
  "use strict";
  const tagOf = (value) => Object.prototype.toString.call(value).slice(8, -1);
  const refuse = (what) => {
    const error = new Error(what + " could not be cloned.");
    error.name = "DataCloneError";
    throw error;
  };
  const ERRORS = { Error, EvalError, RangeError, ReferenceError, SyntaxError, TypeError, URIError };
  const VIEWS = ["Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array", "Uint32Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array"];
  const structuredClone = function structuredClone(value) {
    if (arguments.length === 0) throw new TypeError("The value argument is required.");
    const seen = new Map();
    const remember = (source, copy) => {
      seen.set(source, copy);
      return copy;
    };
    const copy = (source) => {
      if (typeof source === "symbol") refuse("A symbol");
      if (typeof source === "function") refuse("A function");
      if (source === null || typeof source !== "object") return source;
      if (seen.has(source)) return seen.get(source);
      const tag = tagOf(source);
      if (tag === "Date") return remember(source, new Date(source.getTime()));
      if (tag === "RegExp") return remember(source, new RegExp(source.source, source.flags));
      if (tag === "ArrayBuffer") return remember(source, source.slice(0));
      if (tag === "Boolean" || tag === "Number" || tag === "String" || tag === "BigInt") return remember(source, Object(source.valueOf()));
      if (VIEWS.includes(tag)) {
        const buffer = copy(source.buffer);
        return remember(source, new globalThis[tag](buffer, source.byteOffset, source.length));
      }
      if (tag === "DataView") return remember(source, new DataView(copy(source.buffer), source.byteOffset, source.byteLength));
      if (tag === "Map") {
        const out = remember(source, new Map());
        for (const [key, item] of source) out.set(copy(key), copy(item));
        return out;
      }
      if (tag === "Set") {
        const out = remember(source, new Set());
        for (const item of source) out.add(copy(item));
        return out;
      }
      if (tag === "Error" || source instanceof Error) {
        const Kind = Object.hasOwn(ERRORS, source.name) ? ERRORS[source.name] : Error;
        const out = remember(source, new Kind(String(source.message)));
        if (typeof source.stack === "string") out.stack = source.stack;
        if (Object.hasOwn(source, "cause")) out.cause = copy(source.cause);
        return out;
      }
      if (tag === "Array") {
        const out = remember(source, new Array(source.length));
        for (const key of Object.keys(source)) out[key] = copy(source[key]);
        return out;
      }
      if (tag !== "Object") refuse("A " + tag);
      const out = remember(source, {});
      for (const key of Object.keys(source)) out[key] = copy(source[key]);
      return out;
    };
    return copy(value);
  };
  Object.defineProperty(globalThis, "structuredClone", { value: structuredClone, writable: true, configurable: true, enumerable: false });
})()`;
