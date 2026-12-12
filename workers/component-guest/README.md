# Component guest

The [offline component author](../../tools/component-author/README.md) runs each description in a fresh [QuickJS WebAssembly runtime](https://github.com/justjake/quickjs-emscripten). The runtime sets a 4 MiB heap limit, 128 KiB stack and 100 ms interrupt deadline. Source is limited to 32 KiB and the serialized input and output to 16 KiB each. No host functions or module loader are provided. Date and Math.random are removed to reduce replay variation.

The caller validates the returned JSON against the versioned definition. Tests exercise timeout, host API absence, oversize data and hash mismatches. The interrupt handler is cooperative. Desktop execution of third-party artifacts still needs an independently supervised worker, trust policy and verified projection path.
