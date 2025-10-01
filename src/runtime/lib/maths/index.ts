import Environment from "../../environment";
import {
    HS_FLOAT,
    HS_NATIVE_FUNCTION,
    ObjectValue,
    RuntimeValue,
} from "../../value";

export function loadMathLibrary(env: Environment): ObjectValue {
    const props = new Map<string, RuntimeValue>();

    props.set(
        "sqrt",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.sqrt(x.value));
        })
    );

    props.set(
        "pow",
        HS_NATIVE_FUNCTION(([x, y]: RuntimeValue[]) => {
            return HS_FLOAT(Math.pow(x.value, y.value));
        })
    );

    props.set(
        "sin",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.sin(x.value));
        })
    );

    props.set(
        "asin",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.asin(x.value));
        })
    );

    props.set(
        "cos",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.cos(x.value));
        })
    );

    props.set(
        "acos",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.acos(x.value));
        })
    );

    props.set(
        "tan",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.tan(x.value));
        })
    );

    props.set(
        "atan",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.atan(x.value));
        })
    );

    props.set(
        "atan2",
        HS_NATIVE_FUNCTION(([x, y]: RuntimeValue[]) => {
            return HS_FLOAT(Math.atan2(x.value, y.value));
        })
    );

    props.set(
        "log",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.log(x.value));
        })
    );

    props.set(
        "exp",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.exp(x.value));
        })
    );

    props.set(
        "round",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.round(x.value));
        })
    );

    props.set(
        "floor",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.floor(x.value));
        })
    );

    props.set(
        "ceil",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.ceil(x.value));
        })
    );

    props.set(
        "abs",
        HS_NATIVE_FUNCTION(([x]: RuntimeValue[]) => {
            return HS_FLOAT(Math.abs(x.value));
        })
    );

    props.set(
        "random",
        HS_NATIVE_FUNCTION(() => {
            return HS_FLOAT(Math.random());
        })
    );

    props.set(
        "min",
        HS_NATIVE_FUNCTION(([x, y]: RuntimeValue[]) => {
            return HS_FLOAT(Math.min(x.value, y.value));
        })
    );

    props.set(
        "max",
        HS_NATIVE_FUNCTION(([x, y]: RuntimeValue[]) => {
            return HS_FLOAT(Math.max(x.value, y.value));
        })
    );

    props.set("PI", HS_FLOAT(Math.PI));

    props.set("E", HS_FLOAT(Math.E));

    props.set("LN2", HS_FLOAT(Math.LN2));

    props.set("LN10", HS_FLOAT(Math.LN10));

    props.set("SQRT1_2", HS_FLOAT(Math.SQRT1_2));

    props.set("SQRT2", HS_FLOAT(Math.SQRT2));

    return {
        type: "object",
        properties: props,
    } as ObjectValue;
}