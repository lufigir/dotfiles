/**
 * ¿Las reglas siguen mordiendo?
 *
 * Un config de lint es la única parte ejecutable de la arquitectura, y también la
 * única que puede dejar de funcionar sin que nada se ponga rojo. Una regla que
 * desaparece de oxlint, un plugin que deja de cargar, una negación `!` que cambia de
 * semántica: el resultado es siempre el mismo, un `oxlint` que sale con cero errores
 * y una frontera que ya no existe. Cero errores es exactamente lo que esperabas ver,
 * así que nadie se entera.
 *
 * Esto invierte la prueba. `fixtures/` es código que DEBE fallar, y cada línea marcada
 * con `CLEAN:` es código que NO debe reportar nada. El fixture es la especificación.
 *
 *     node lint/rule-tests/check.mjs
 *
 * Córrelo después de actualizar oxlint, después de re-vendorizar anti-slop, y en un
 * proyecto que ya copió el preset, después de adaptar la tabla de boundaries: es lo
 * que distingue una negación que reabre de una que se come la regla entera.
 *
 * Monta un proyecto de verdad en un temporal para correr. No es ceremonia: los globs
 * de `overrides` y los `specifier` de `jsPlugins` resuelven contra el DIRECTORIO DEL
 * CONFIG, así que el preset solo se comporta como se va a comportar cuando el config
 * está en la raíz con `tools/` al lado. Probarlo en su sitio probaría otra cosa.
 */

import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/**
 * La raíz es donde vive `oxlint.config.ts`, y se busca subiendo. Así el mismo archivo
 * funciona en dos sitios: dentro del preset en dotfiles, y copiado dentro de un
 * proyecto bajo `tools/oxlint/rule-tests/`. Sin esto habría dos copias divergiendo.
 */
const root = findUp("oxlint.config.ts");
const modules = findUp(join("node_modules", "oxlint", "bin", "oxlint"));

function findUp(relative) {
  let directory = here;

  while (true) {
    if (existsSync(join(directory, relative))) return directory;

    const parent = dirname(directory);
    if (parent === directory) {
      console.error(
        `Could not find \`${relative}\` walking up from \`${here}\`.\n` +
          "Run the verifier from a repo that already has the preset copied into its root.",
      );
      process.exit(1);
    }

    directory = parent;
  }
}

/**
 * Cuántas veces tiene que reportar cada regla. Es un mínimo, no una igualdad: que una
 * regla reporte de más es ruido, se ve en el diff y se discute. Que reporte de menos
 * es la frontera perdida, que es el fallo silencioso que esto persigue.
 */
const EXPECTED = [
  ["evidence.fixture.ts", "no-chained-type-assertions", 1],
  ["evidence.fixture.ts", "require-safety-comment-for-type-assertion", 2],
  ["evidence.fixture.ts", "no-unknown-parameters", 1],
  ["evidence.fixture.ts", "no-unknown-returns", 1],
  ["evidence.fixture.ts", "no-known-value-widening", 1],
  ["evidence.fixture.ts", "no-unknown-type-aliases", 1],
  ["evidence.fixture.ts", "no-unsafe-dictionary-type", 1],
  ["evidence.fixture.ts", "no-runtime-typeof", 1],
  ["evidence.fixture.ts", "no-conditional-empty-object-spread", 1],

  // La regla type-aware: si el tsconfig del stage deja de cargar, cae esta.
  ["async.fixture.ts", "no-floating-promises", 1],

  // Seguridad: los sinks de `security.fixture.tsx`.
  ["security.fixture.tsx", "no-eval", 1],
  ["security.fixture.tsx", "no-new-func", 1],
  ["security.fixture.tsx", "no-script-url", 1],
  ["security.fixture.tsx", "no-danger", 1],
  ["security.fixture.tsx", "iframe-missing-sandbox", 1],
  ["security.fixture.tsx", "jsx-no-script-url", 1],
  ["security.fixture.tsx", "jsx-no-target-blank", 1],
  ["security.fixture.tsx", "require-post-message-target-origin", 1],
  ["practices.fixture.ts", "no-process-env", 1],
  ["practices.fixture.ts", "no-restricted-properties", 1],

  // React: lo que la categoría `correctness` no trae.
  // ADAPTAR: si `next.config` tiene `reactCompiler: true`, quita la fila de
  // `jsx-no-constructed-context-values` (el compilador memoiza el `value`).
  ["hooks.fixture.tsx", "rules-of-hooks", 1],
  ["hooks.fixture.tsx", "no-unstable-nested-components", 1],
  ["hooks.fixture.tsx", "no-array-index-key", 1],
  ["hooks.fixture.tsx", "jsx-no-constructed-context-values", 1],
  ["hooks.fixture.tsx", "button-has-type", 1],

  // Tipos, y una regla de cada plugin que `plugins` reemplaza: si `unicorn`,
  // `oxc` o `promise` salen de la lista, cae su fila.
  ["types.fixture.ts", "switch-exhaustiveness-check", 1],
  ["types.fixture.ts", "only-throw-error", 1],
  ["types.fixture.ts", "no-misused-promises", 1],
  ["types.fixture.ts", "no-new-array", 1],
  ["types.fixture.ts", "const-comparisons", 1],
  ["types.fixture.ts", "no-multiple-resolved", 1],

  // Buenas prácticas y escala.
  ["practices.fixture.ts", "eqeqeq", 1],
  ["practices.fixture.ts", "no-await-in-loop", 1],
  ["practices.fixture.ts", "no-console", 1],
  ["practices.fixture.ts", "no-array-sort", 1],
  ["practices.fixture.ts", "max-params", 1],
  ["barrel.fixture.ts", "no-barrel-file", 1],

  // Design system: cada regla de @shadcn/lint contra el theme y el Button de
  // `fixtures/`. Si falta `components.json` o el theme no carga, varias caen a
  // la vez, que es la señal de que la discovery se rompió y no una regla.
  ["design-system.fixture.tsx", "no-raw-colors", 1],
  ["design-system.fixture.tsx", "no-restyle", 1],
  ["design-system.fixture.tsx", "no-arbitrary-values", 1],
  ["design-system.fixture.tsx", "no-inline-styles", 1],
  ["design-system.fixture.tsx", "no-unknown-classes", 1],
  ["design-system.fixture.tsx", "require-static-classes", 1],

  // La frontera (alias + bypass por `../`), y la policy que no puede tocar el framework.
  ["boundaries.fixture.ts", "no-restricted-imports", 5],
  ["orders.policy.ts", "no-restricted-imports", 1],

  // El bypass `../` en cada bloque que lo cierra. `app/`, `components/` y el DAL ya
  // lo prueban arriba; estas tres filas cubren los demás: `data/` sin DAL, una
  // policy y `lib/`. Cuatro formas por bloque: `..`, `../x`, `./..` y `./../x`.
  ["data-parent.fixture.ts", "no-restricted-imports", 4],
  ["parent.policy.ts", "no-restricted-imports", 4],
  ["lib-parent.fixture.ts", "no-restricted-imports", 4],

  // Entre módulos: las actions ajenas y el `../`, dos imports que deben caer.
  // Las líneas CLEAN prueban que leer el DAL de otro módulo sigue abierto.
  ["billing.dal.ts", "no-restricted-imports", 2],

  // Casa: la frontera servidor/cliente (alias y ruta relativa `../../`).
  ["billing.dal.ts", "dal-imports-server-only", 1],
  ["billing.actions.ts", "action-asserts-identity", 1],
  ["order-card.fixture.tsx", "no-server-code-in-client", 2],
  ["order-card.fixture.tsx", "no-restricted-imports", 1],

  // Casa: un efecto vive en un hook con nombre, el código de producto no lleva
  // comentarios, y `components/ui/**` (código de registro del CLI) queda exento
  // de ambas. Las filas con 0 existen por sus líneas CLEAN.
  ["effects.fixture.tsx", "no-effect-outside-hooks", 2],
  ["use-clock.ts", "no-effect-outside-hooks", 0],
  ["comments.fixture.ts", "no-comments", 2],
  ["button.tsx", "no-comments", 0],
  ["button.tsx", "no-effect-outside-hooks", 0],

  ["interpolation.fixture.ts", "restrict-template-expressions", 1],
  ["interpolation.test.ts", "restrict-template-expressions", 0],
  ["scripts/interpolation.ts", "restrict-template-expressions", 0],
  ["scripts/interpolation.ts", "no-comments", 0],
];

/**
 * La estructura, con la misma inversión: `.ls-lint.yml` contra un árbol que DEBE
 * fallar, más carpetas que NO deben reportar nada. ls-lint no lee el contenido, así
 * que el árbol se arma aquí con archivos vacíos en lugar de vivir en `fixtures/`:
 * esta tabla es la especificación. Las rutas son las del perfil de una app; en un
 * proyecto que las adaptó (`src/lib`), se adaptan aquí también.
 */
const STRUCTURE = [
  // [carpeta, archivos, regla que debe caer, o null si la carpeta debe quedar limpia]
  ["lib", [...names("shared", 5, ".ts"), ...names("view", 4, ".tsx")], "exists"],
  ["lib/orders", names("order", 16, ".ts"), "exists"],
  ["data", ["loose.ts"], "exists"],
  ["app/(app)/orders/_components", names("row", 16, ".tsx"), "exists"],
  ["lib/billing", ["BadName.ts"], "kebabcase"],
  // CLEAN: los tests no gastan cupo, porque `.test.ts` es extensión compuesta.
  ["lib/__tests__", names("case", 30, ".test.ts"), null],
  // CLEAN: la terna DTO/policy/DAL tampoco, y cinco helpers caben en un módulo.
  [
    "data/orders",
    [...names("helper", 5, ".ts"), "orders.dto.ts", "orders.policy.ts", "orders.dal.ts"],
    null,
  ],
  // CLEAN: las primitivas que escribe el CLI de shadcn no tienen tope.
  ["components/ui", names("primitive", 30, ".tsx"), null],
];

function names(stem, count, extension) {
  return Array.from({ length: count }, (_, index) => `${stem}-${index}${extension}`);
}

function structureFailures() {
  const bin = join(modules, "node_modules", "@ls-lint", "ls-lint", "bin", "cli.js");
  if (!existsSync(bin)) {
    return ["`@ls-lint/ls-lint` is not installed, so the structure rules were never checked."];
  }

  const tree = mkdtempSync(join(tmpdir(), "lint-structure-"));

  try {
    cpSync(join(root, ".ls-lint.yml"), join(tree, ".ls-lint.yml"));
    for (const [directory, files] of STRUCTURE) {
      mkdirSync(join(tree, directory), { recursive: true });
      for (const name of files) writeFileSync(join(tree, directory, name), "");
    }

    // Sale con 1 por diseño. Reporta una línea por carpeta o archivo que falla:
    // `lib failed for \`.*\` rules: exists:0-8 (found 9)`.
    const run = spawnSync(process.execPath, [bin], { cwd: tree, encoding: "utf8" });
    const reports = `${run.stdout}\n${run.stderr}`
      .split(/\r?\n/)
      .filter((line) => line.includes(" failed for "))
      .map((line) => ({
        path: line.slice(0, line.indexOf(" failed for ")).replaceAll("\\", "/"),
        line,
      }));

    // `exists` se reporta con la ruta de la carpeta; una regla de nombre, con la del
    // archivo. Una subcarpeta (`lib/orders`) tiene la misma forma que un archivo de
    // `lib`, así que la carpeta se identifica por la regla y no por la ruta.
    const about = (directory) =>
      reports.filter(({ path, line }) =>
        line.includes("exists:")
          ? path === directory
          : path.startsWith(`${directory}/`) && !path.slice(directory.length + 1).includes("/"),
      );

    const failures = [];
    for (const [directory, , rule] of STRUCTURE) {
      const hits = about(directory);
      if (rule !== null && !hits.some(({ line }) => line.includes(rule))) {
        failures.push(
          `${directory}: expected \`${rule}\` from .ls-lint.yml, got nothing. The rule vanished or its glob no longer matches.`,
        );
      }
      if (rule === null && hits.length > 0) {
        failures.push(`${directory}: reported on a folder that must stay clean. ${hits[0].line}`);
      }
    }
    return failures;
  } finally {
    rmSync(tree, { recursive: true, force: true });
  }
}

// Fuera del repo, en el temporal del sistema. Dentro no sirve: oxlint respeta
// `.gitignore` y `--no-ignore` no lo anula, así que un stage ignorado por git no
// tendría un solo archivo que lintear, y uno no ignorado acabaría en un commit el día
// que una corrida se muera a medias.
const stage = mkdtempSync(join(tmpdir(), "lint-preset-"));

try {
  // El config hace `import { defineConfig } from "oxlint"`, así que necesita un
  // `node_modules` a mano. Una junction en lugar de una copia: instantánea, y en
  // Windows no pide privilegios de administrador.
  symlinkSync(join(modules, "node_modules"), join(stage, "node_modules"), "junction");

  cpSync(join(root, "tools"), join(stage, "tools"), { recursive: true });
  cpSync(join(root, "oxlint.config.ts"), join(stage, "oxlint.config.ts"));
  cpSync(join(root, ".oxfmtrc.json"), join(stage, ".oxfmtrc.json"));
  cpSync(join(here, "fixtures"), stage, { recursive: true });

  // El config `.ts` no carga sin esto, y `@/*` tiene que resolver para que las
  // reglas type-aware vean los fixtures como un proyecto y no como archivos sueltos.
  writeFileSync(
    join(stage, "package.json"),
    JSON.stringify({ name: "lint-preset-stage", private: true, type: "module" }, null, 2),
  );
  writeFileSync(
    join(stage, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          strict: true,
          target: "esnext",
          module: "preserve",
          moduleResolution: "bundler",
          jsx: "preserve",
          paths: { "@/*": ["./*"] },
        },
      },
      null,
      2,
    ),
  );

  const raw = runOxlint(stage, ["."], { OXLINT_IGNORE_DEBT: "1" });
  const diagnostics = parse(raw);
  const failures = [
    ...missingRules(diagnostics),
    ...noisyOnCleanLines(diagnostics),
    ...structureFailures(),
    ...(await debtFailures(root)),
    ...(await debtSelfTests(stage)),
    ...formatFailures(stage),
  ];

  if (failures.length > 0) {
    console.error(`\nRules stopped biting (${failures.length}):\n`);
    for (const failure of failures) console.error(`  - ${failure}`);
    console.error(
      "\nDo not edit `fixtures/` to make this pass: the fixture is the specification.\n" +
        "Fix the config, the plugin, or the oxlint version.\n",
    );
    process.exitCode = 1;
  } else {
    console.log(
      `${EXPECTED.length} rules and ${STRUCTURE.length} structure cases bite, and what is marked CLEAN is still clean.`,
    );
  }
} finally {
  rmSync(stage, { recursive: true, force: true });
}

function runOxlint(cwd, targets = ["."], extraEnv = {}) {
  // El bin de oxlint es un script de Node, así que se invoca directo en vez de por
  // `npx`: sin shell, sin resolver un `.cmd` en Windows, sin el aviso de Node sobre
  // pasar argumentos a través de un shell.
  const bin = join(modules, "node_modules", "oxlint", "bin", "oxlint");

  try {
    // Sale con código distinto de cero por diseño: el fixture está lleno de
    // errores. Lo que importa es el JSON.
    return execFileSync(
      process.execPath,
      [bin, "--type-aware", "-c", "oxlint.config.ts", "-f", "json", ...targets],
      { cwd, encoding: "utf8", env: { ...process.env, ...extraEnv } },
    );
  } catch (error) {
    if (typeof error.stdout === "string" && error.stdout.length > 0) return error.stdout;
    throw error;
  }
}

/**
 * Invariantes del mapa `DEBT` en `oxlint.config.ts`:
 *   1. Solo archivos exactos, nunca globs (`src/foo.ts`, nunca `src/foo/**`).
 *   2. Todo archivo listado existe en el repo y la regla no está vacía.
 *   3. Sin entradas viejas: cada archivo listado todavía viola su regla cuando `DEBT`
 *      se desactiva (`OXLINT_IGNORE_DEBT=1`). Si ya la cumple, falla para sacarlo.
 *
 * NO detecta entradas nuevas: añadir un archivo que de verdad viola su regla pasa
 * verde. Esa parte de "solo puede encoger" la vigila el review del PR.
 */
async function debtFailures(directory, debt) {
  const DEBT =
    debt ?? (await import(pathToFileURL(join(directory, "oxlint.config.ts")).href)).DEBT;
  const failures = [];
  const validPairs = [];

  for (const [rule, files] of Object.entries(DEBT)) {
    if (!Array.isArray(files) || files.length === 0) {
      failures.push(`DEBT["${rule}"]: empty list. Remove the rule key from DEBT.`);
      continue;
    }
    for (const file of files) {
      if (
        typeof file !== "string" ||
        /[*?[\]{}:\\]/.test(file) ||
        /^[!/-]/.test(file) ||
        file.split("/").some((part) => part === "" || part === "." || part === "..")
      ) {
        failures.push(
          `DEBT["${rule}"]: "${file}" must be an exact path relative to the config, with forward slashes and no globs.`,
        );
        continue;
      }
      if (!statSync(join(directory, file), { throwIfNoEntry: false })?.isFile()) {
        failures.push(`DEBT["${rule}"]: "${file}" is missing or is not a file. Remove it from DEBT.`);
        continue;
      }
      validPairs.push([rule, file]);
    }
  }

  if (validPairs.length === 0) return failures;

  const targets = [...new Set(validPairs.map(([, file]) => file))];
  const diagnostics = parse(runOxlint(directory, targets, { OXLINT_IGNORE_DEBT: "1" }));

  for (const [rule, file] of validPairs) {
    const separator = rule.lastIndexOf("/");
    const code = separator === -1 ? null : `${rule.slice(0, separator)}(${rule.slice(separator + 1)})`;
    const stillViolates = diagnostics.some((d) => {
      const diagFile = relative(directory, resolve(directory, fileOf(d))).replaceAll("\\", "/");
      return diagFile === file && (code === null ? ruleOf(d) === rule : d.code === code);
    });
    if (!stillViolates) {
      failures.push(
        `DEBT["${rule}"]: "${file}" no longer violates \`${rule}\`. Remove it from DEBT.`,
      );
    }
  }

  return failures;
}

/**
 * `DEBT` ship vacío, así que `debtFailures` no tendría nada que revisar y podría
 * dejar de morder sin que nada se pusiera rojo. Aquí se le dan mapas de prueba contra
 * el stage (donde `practices.fixture.ts` viola `no-console` y `lib/db/client.ts` no).
 */
async function debtSelfTests(directory) {
  const cases = [
    ["a glob entry is rejected", { "no-console": ["app/**"] }, /no globs/],
    ["a missing file is rejected", { "no-console": ["nope.ts"] }, /missing or is not a file/],
    ["an empty list is rejected", { "no-console": [] }, /empty list/],
    [
      "a stale entry is rejected",
      { "no-console": ["lib/db/client.ts"] },
      /no longer violates/,
    ],
    ["a valid entry is accepted", { "no-console": ["practices.fixture.ts"] }, null],
  ];

  const failures = [];
  for (const [name, map, expected] of cases) {
    const got = await debtFailures(directory, map);
    const ok = expected === null ? got.length === 0 : got.some((line) => expected.test(line));
    if (!ok) {
      failures.push(
        `DEBT verifier: ${name} did not behave (got ${got.length === 0 ? "no failures" : got.join(" | ")}).`,
      );
    }
  }
  return failures;
}

/**
 * oxfmt: el ordenado de clases de Tailwind (`className`, `cn()` y `cva()`) y el
 * ignore de `.claude/**`. Un `.oxfmtrc.json` que pierde `functions` o `stylesheet`
 * deja de ordenar en silencio, y uno que pierde el ignore reescribe skills ajenas.
 */
function formatFailures(directory) {
  const bin = join(modules, "node_modules", "oxfmt", "bin", "oxfmt");
  const run = (args) =>
    spawnSync(process.execPath, [bin, ...args], { cwd: directory, encoding: "utf8" });
  const failures = [];

  mkdirSync(join(directory, ".claude"), { recursive: true });
  writeFileSync(
    join(directory, "unsorted.tsx"),
    'export const A = () => <div className="p-4 flex">{cn("p-2 flex", cva("p-1 flex"))}</div>;\n',
  );
  writeFileSync(join(directory, ".claude", "skip.ts"), "const   x  =  1\n");

  const formatted = run(["unsorted.tsx"]);
  const text = readFileSync(join(directory, "unsorted.tsx"), "utf8");
  if (formatted.status !== 0) {
    failures.push(`oxfmt failed on the test file: ${formatted.stderr.trim()}`);
  }
  for (const sorted of ['className="flex p-4"', 'cn("flex p-2"', 'cva("flex p-1"']) {
    if (!text.includes(sorted)) {
      failures.push(
        `oxfmt did not sort Tailwind classes into \`${sorted}\`. Check \`sortTailwindcss\` (\`stylesheet\` and \`functions\`) in .oxfmtrc.json.`,
      );
    }
  }

  // Con el ignore, el único archivo no tiene a quién formatear y oxfmt sale con 2;
  // sin él, lo marca mal formateado y sale con 1.
  const ignored = run(["--check", ".claude/skip.ts"]);
  if (ignored.status !== 2) {
    failures.push(
      `oxfmt checked a file under .claude/ (exit ${ignored.status}). \`ignorePatterns\` in .oxfmtrc.json lost \`.claude/**\`.`,
    );
  }

  return failures;
}

function parse(raw) {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : (parsed.diagnostics ?? []);
  } catch {
    console.error("oxlint did not return JSON. Raw output:\n");
    console.error(raw);
    process.exit(1);
  }
}

/** `anti-slop(no-unknown-returns)` y `eslint(no-restricted-imports)` -> el nombre pelado. */
function ruleOf(diagnostic) {
  return String(diagnostic.code ?? "").replace(/^.*\(|\)$/g, "");
}

function fileOf(diagnostic) {
  return String(diagnostic.filename ?? "").replaceAll("\\", "/");
}

function lineOf(diagnostic) {
  return diagnostic.labels?.[0]?.span?.line ?? -1;
}

function* missingRules(diagnostics) {
  for (const [file, rule, least] of EXPECTED) {
    const hits = diagnostics.filter((d) => fileOf(d).endsWith(file) && ruleOf(d) === rule);
    if (hits.length < least) {
      yield `${file}: expected at least ${least} of \`${rule}\`, got ${hits.length}. The rule vanished, fell out of the config, or its plugin failed to load.`;
    }
    if (least === 0 && hits.length > 0) {
      yield `${file}: expected no \`${rule}\` diagnostics, got ${hits.length}. Check its override.`;
    }
  }
}

/**
 * Lo que NO puede reportar. Cada `CLEAN:` en un fixture es una afirmación de que esa
 * línea es código correcto, y la razón va escrita al lado. Si una regla empieza a
 * marcarla, se volvió ruidosa, o una negación dejó de reabrir lo que debía, que es la
 * forma en que una tabla de boundaries pasa a denegar de más sin que nadie lo note.
 */
function* noisyOnCleanLines(diagnostics) {
  const files = [...new Set(EXPECTED.map(([file]) => file))];

  for (const file of files) {
    const path = findFixture(file);
    if (path === undefined) continue;

    const lines = readFileSync(path, "utf8").split(/\r?\n/);

    for (const [index, text] of lines.entries()) {
      if (!text.includes("CLEAN:")) continue;

      const line = index + 1;
      // El marcador CLEAN es un comentario, así que `no-comments` lo reporta en todo
      // fixture de producto. Las exenciones se comprueban con las filas de cero.
      const hit = diagnostics.find(
        (d) =>
          fileOf(d).endsWith(file) &&
          lineOf(d) === line &&
          !(ruleOf(d) === "no-comments" && file !== "comments.fixture.ts"),
      );

      if (hit !== undefined) {
        const why = text.slice(text.indexOf("CLEAN:") + "CLEAN:".length).trim();
        yield `${file}:${line}: \`${ruleOf(hit)}\` reported on a line marked clean. ${why}`;
      }
    }
  }
}

function findFixture(file) {
  const fixtures = join(here, "fixtures");
  const match = readdirSync(fixtures, { recursive: true }).find((path) => {
    const normalized = String(path).replaceAll("\\", "/");
    return normalized === file || normalized.endsWith(`/${file}`);
  });
  return match === undefined ? undefined : join(fixtures, String(match));
}
