// Un archivo de `data/` que no es DAL: cada forma de subir con `..` debe reportar.
// Quitar `NO_PARENT_IMPORTS` del bloque de `data/**/*.ts` deja todo esto en silencio.
import "..";
import "../geo/geo.dal";
import "./..";
import "./../geo/geo.dal";
import type { OrderDTO } from "./orders.dto"; // CLEAN: un import hermano `./` dentro de la misma carpeta sigue abierto.

export type Parent = OrderDTO;
