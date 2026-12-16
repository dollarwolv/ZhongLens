import fs from "node:fs";
import path from "node:path";

// Chrome extensions block new Function(). OpenCV uses it to generate four
// wrappers at runtime. Use normal functions instead, without changing the
// installed library or relaxing the extension's security policy.
export function extensionOpenCV() {
  const source = path.resolve("node_modules/@techstark/opencv-js/dist/opencv.js");
  const output = path.resolve("node_modules/.cache/zhonglens/opencv.cjs");
  const original = fs.readFileSync(source, "utf8");
  const patched = original
    .replace(
      /function createNamedFunction\(name,body\).*?(?=function extendError\()/,
      `function createNamedFunction(name, body) {
        const wrapper = function (...args) { return body.apply(this, args); };
        Object.defineProperty(wrapper, "name", { value: name });
        return wrapper;
      }`
    )
    .replace(
      /function makeDynCaller\(dynCall\).*?(?=var fp;)/,
      `function makeDynCaller(dynCall) {
        return function (...args) { return dynCall(rawFunction, ...args); };
      }`
    )
    // Convert arguments between JavaScript and WebAssembly without generating code.
    .replace(
      /var argsList="";var argsListWired=.*?(?=function heap32VectorToArray)/,
      `return function (...args) {
        if (args.length !== argCount - 2) throwBindingError(humanName);
        const types = argTypes.slice(isClassMethodFunc ? 1 : 2);
        if (isClassMethodFunc) args.unshift(this);
        const stack = needsDestructorStack ? [] : null;
        const values = types.map((type, i) => type.toWireType(stack, args[i]));
        const result = cppInvokerFunc(cppTargetFunc, ...values);
        if (stack) runDestructors(stack);
        else types.forEach((type, i) => type.destructorFunction?.(values[i]));
        if (returns) return argTypes[0].fromWireType(result);
      };
      }`
    )
    .replace(
      /var signatureName=retType.name.*?(?=function __emval_get_property)/,
      `return __emval_addMethodCaller(function (handle, name, destructors, pointer) {
        const params = types.slice(1);
        const values = params.map(type => {
          const value = type.readValueFromPointer(pointer);
          pointer += type.argPackAdvance;
          return value;
        });
        const result = handle[name](...values);
        params.forEach((type, i) => type.deleteObject?.(values[i]));
        if (!retType.isVoid) return retType.toWireType(destructors, result);
      });
      }`
    );

  if (patched.includes("new Function(") || patched.includes("new_(Function,")) {
    throw new Error("OpenCV changed. Check its extension compatibility wrappers.");
  }

  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, patched);
  return output;
}
