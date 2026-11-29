// `lib/` no sube: cada forma de subir con `..` debe reportar en su bloque.
import "..";
import "../data/orders/orders.dal";
import "./..";
import "./../data/orders/orders.dal";
import { browserClient } from "./db/client"; // CLEAN: bajar a una subcarpeta con `./` es legal.

export const parent = String(browserClient);
