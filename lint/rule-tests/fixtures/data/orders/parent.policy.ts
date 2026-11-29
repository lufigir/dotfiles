// Una policy: cada forma de subir con `..` debe reportar, también en su propio bloque.
import "..";
import "../geo/geo.dal";
import "./..";
import "./../geo/geo.dal";
import type { OrderDTO } from "./orders.dto"; // CLEAN: el DTO hermano es lo único que una policy puede importar.

export const parent = (order: OrderDTO) => order.id.length > 0;
