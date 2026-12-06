// DesignerPRO addition — Jest-only stub. `file-type` is ESM-only; Node 22
// `require()`s it at runtime, but Jest's CommonJS runtime cannot. None of the
// DesignerPRO fork specs exercise file sniffing.
export const fileTypeFromBuffer = async () => undefined;
export const fileTypeStream = async (stream: unknown) => stream;
