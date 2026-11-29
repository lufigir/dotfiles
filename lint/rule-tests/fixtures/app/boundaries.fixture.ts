// `no-restricted-imports`, y sobre todo la NEGACIÓN y el bypass relativo.
//
// Deben reportar el alias directo a `lib/db/admin` y cada forma de subir con `..`.
// El cliente de navegador sigue abierto por `!@/lib/db/client`.

import { serviceRoleClient } from "@/lib/db/admin";
import { serviceRoleClient as relativeAdmin } from "../lib/db/admin";
import { serviceRoleClient as dottedAdmin } from "./../lib/db/admin";
import "..";
import "./..";
import { browserClient } from "@/lib/db/client"; // CLEAN: la negación `!@/lib/db/client` dejó de reabrir el import legal, así que la tabla de boundaries está denegando de más.

export const usa = serviceRoleClient + relativeAdmin + dottedAdmin + browserClient;
