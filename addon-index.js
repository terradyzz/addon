// Daftarkan berkas kelompok add-on di sini. Satu berkas boleh berisi banyak add-on.
import boboiboy from "./addons/boboiboy.js";
import ultraman from "./addons/ultraman.js";
import kamenrider from "./addons/kamenrider.js";
import utility from "./addons/utility.js";

export default [
  ...boboiboy,
  ...ultraman,
  ...kamenrider,
  ...utility
];
