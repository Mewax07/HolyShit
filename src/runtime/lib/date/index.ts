import Environment from "../../environment";
import {
    HS_FLOAT,
    HS_NATIVE_FUNCTION,
    ObjectValue,
    RuntimeValue,
} from "../../value";

export function loadDateLibrary(env: Environment): ObjectValue {
    const props = new Map<string, RuntimeValue>();

    props.set(
        "now",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Date.now());
        })
    );

    return {
        type: "object",
        properties: props,
    } as ObjectValue;
}