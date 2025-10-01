import fs from "fs";

function readFile(filename: string, encoding: any, callback: any) {
    fs.readFile(filename, encoding, callback);
}