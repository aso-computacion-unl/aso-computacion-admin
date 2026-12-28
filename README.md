<div align="center">

<img src="docs/assets/logo.svg" alt="Logo de ASO Computación" width="140">

# Panel de administración · ASO Computación

**La directiva edita el sitio público de la asociación sin escribir una línea de código.**

[![CI](https://github.com/aso-computacion-unl/aso-computacion-admin/actions/workflows/ci.yml/badge.svg)](https://github.com/aso-computacion-unl/aso-computacion-admin/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-2bb2e4.svg)](LICENSE)

[Sitio público](https://aso-computacion-landing.pages.dev) ·
[Panel](https://aso-computacion-admin.vercel.app) (acceso solo para la directiva) ·
[Documentación](https://aso-computacion-unl.github.io/aso-computacion-admin/)

</div>

## Qué es

Este panel permite que la directiva de ASO Computación mantenga el contenido del [sitio público](https://aso-computacion-landing.pages.dev): actividades con fotos, novedades, preguntas frecuentes, comandos de la terminal, directiva, qué hacemos, redes sociales, aliados y textos del sitio. Cada cambio publicado le pide al sitio que se reconstruya a los pocos segundos, sin pasar por el código; el sitio se actualiza cuando termina esa construcción. El mismo servicio aloja el **foro de estudiantes** (`/foro`) y las **páginas de inscripción a eventos**. Cómo encajan el panel y el sitio está en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/inicio.png" alt="Pantalla de inicio del panel, con cuatro tareas, lo pendiente y lo que viene"><br><sub><b>Inicio:</b> qué quieres hacer, lo pendiente y lo que viene.</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/eventos.png" alt="Lista de actividades con sus inscritos y si están publicadas"><br><sub><b>Actividades:</b> qué está publicado y cuánta gente se inscribió.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/noticia.png" alt="Edición de una novedad con vista previa en vivo"><br><sub><b>Novedades:</b> la vista previa se actualiza mientras se escribe.</sub></td>
    <td width="50%" align="center"><img src="docs/assets/screenshots/movil.png" alt="Inicio del panel en un teléfono" width="260"><br><sub><b>En el teléfono:</b> el panel también se usa desde el celular.</sub></td>
  </tr>
</table>

> Las capturas usan datos de demostración.

## Qué permite

| Sección | Qué se administra |
|---|---|
| **Actividades** | Se crean en cuatro pasos y se pueden dejar sin publicar. Fechas (o solo el mes), tipo, enlace y galería de fotos. Cada actividad elige cómo se inscribe la gente (sin inscripción, con cuenta de Google de la UNL o con un formulario abierto), con cupos y fecha límite opcionales; las inscripciones se ven en **Inscritos**, y solo un administrador puede exportarlas o eliminarlas. Las inscripciones se borran solas 90 días después del evento |
| **Novedades** | Noticias con portada, fecha de publicación y vista previa en vivo |
| **La página: Preguntas** | Preguntas y respuestas, con el orden que se desee y, si se quiere, el comando de terminal que las muestra en el sitio |
| **La página: Comandos** | Los comandos libres de la terminal del sitio: la palabra, su descripción y lo que imprime |
| **La página: Directiva** | Nombre, cargo y foto de cada integrante (nunca datos de contacto) |
| **La página: Qué hacemos** | Las tarjetas que presentan lo que hace la asociación |
| **La página: Aliados** | Nombre y logo de quienes apoyan a la asociación, con un enlace opcional |
| **La página: Redes** | Enlaces a las redes sociales |
| **La página: Textos** | Lema, descripción y texto «Acerca de» (solo administradores) |
| **Ajustes: Papelera** | Lo que se elimina va primero a la papelera: se puede restaurar (como borrador) o, solo un administrador, eliminar para siempre; ahí también se limpian las imágenes que ya no usa nadie |
| **Foro** | Reportes de estudiantes, agrupados por publicación: dejarla u ocultarla con una sola decisión, que se puede deshacer; cerrar una conversación o suspender a un estudiante; quién decidió y cuándo; la lista de miembros para reactivar cuentas; y las categorías del foro (solo administradores) |
| **Ajustes: Equipo** | Quién puede entrar con su cuenta de Google y con qué rol (editor o administrador); se incorporan nuevas personas mediante un enlace de invitación de un solo uso que vence a los 7 días |
| **Ajustes: Mis sesiones** | Dónde hay una sesión abierta y cerrarla; el administrador ve las de todos |
| **Ajustes: Historial** | Quién cambió qué y cuándo (solo administradores) |

Cada elemento se puede publicar u ocultar cuando se desee, y nada llega al sitio hasta que se publica. Los eventos y las noticias además pueden programarse (publicar o retirar en una fecha y hora). Las listas (FAQ, comandos, directiva, pilares, redes y aliados) también se pueden reordenar; eventos, noticias, FAQ y comandos tienen búsqueda y páginas, y todas las listas de contenido permiten acciones en lote. Antes de abrir el foro, un administrador crea al menos una categoría desde el área **Foro**, en **Categorías** (`/admin/foro/categorias`; ver la [guía de despliegue](docs/DEPLOY.md#4b-student-forum-foro)).

## Tecnologías

| Capa | Herramientas |
|---|---|
| Aplicación | Next.js 16 · React 19 · TypeScript |
| Datos | Prisma · PostgreSQL en Neon |
| Imágenes | Cloudinary |
| Correo | Gmail por SMTP (confirmación y recordatorios de inscripción), con un tope diario |
| Identidad y antispam | Google (OAuth) · Cloudflare Turnstile en el formulario abierto de inscripción |
| Despliegue | Vercel (panel) · Cloudflare Pages (sitio público) |
| Errores | Sentry (opcional) |
| Calidad | Arquitectura hexagonal · Vitest · Playwright · CI en GitHub Actions · SonarCloud |

## Cómo está hecho

El panel es la única pieza con servidor y base de datos. El sitio público es estático: lee el contenido publicado al construirse, y el panel le pide reconstruirse después de cada cambio.

```mermaid
flowchart LR
    directiva(["Directiva<br/>Google, Admin o Editor"]) -->|edita| panel
    estudiantes(["Estudiantes<br/>cuenta @unl.edu.ec"]) -->|foro e inscripción UNL| panel
    personas(["Público externo"]) -->|formulario abierto| panel

    subgraph panel["Panel · Next.js en Vercel"]
        admin["/admin"]
        foro["/foro"]
        insc["/inscripciones"]
        api["/api/public/*"]
    end

    panel --- db[("Postgres en Neon")]
    panel --- img[("Cloudinary")]
    panel -->|correos| gmail["Gmail"]
    panel -->|"deploy hook tras publicar"| cf["Landing · Astro en Cloudflare Pages"]
    cf -->|"GET al construir"| api
    visitantes(["Visitantes"]) --> cf
    cf -.->|"enlaces: foro e inscripción"| panel
```

Los diagramas completos (contexto, contenedores, modelo de datos, ciclo de vida de una inscripción, flujos del foro, publicación y seguridad del acceso) están en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Probarlo en local

Se necesita **Node 22** y una base de datos PostgreSQL propia (Docker sirve para levantar una). No debe usarse la de producción.

```sh
cp .env.example .env      # completar los valores __REPLACE_*__
npm ci
npx prisma migrate deploy
npm run dev               # http://localhost:3000
```

`npm ci` genera el cliente de Prisma en `src/generated/prisma` (no se versiona) y `prisma.config.ts` toma `DATABASE_URL` del `.env`.

Sin las variables de Google, el acceso es la contraseña de emergencia (`ADMIN_PASSWORD`). Para ver el panel con contenido de ejemplo: `npm run seed:demo` (solo funciona contra una base local).

El foro de estudiantes (`/foro`) queda apagado hasta definir `FORUM_ALLOWED_EMAIL_DOMAIN=unl.edu.ec` y `FORUM_SESSION_SECRET`, y exige registrar en Google una segunda URI de redirección (`<AUTH_URL>/foro/auth/google/callback`): ver la [guía de despliegue](docs/DEPLOY.md#4b-student-forum-foro).

Las variables de entorno están explicadas en la [referencia técnica](docs/REFERENCIA.md#environment-variables) y el despliegue paso a paso, en la [guía de despliegue](docs/DEPLOY.md).

## Cómo colaborar

El contenido se edita desde el panel, sin tocar el código. Los cambios de código entran por Pull Request contra `main`, con la aprobación del mantenedor y la CI en verde (ver [las reglas de `main`](CONTRIBUTING.md#reglas-de-la-rama-main)). Los errores y las ideas se reportan abriendo un issue.

La guía completa está en [CONTRIBUTING.md](CONTRIBUTING.md): cómo preparar el entorno local, el flujo de trabajo y una guía para cada rol (backend, frontend y QA). Las vulnerabilidades se reportan en privado, como indica [SECURITY.md](SECURITY.md).

## Documentación

Toda la documentación del panel y del sitio público se lee en un solo lugar, con buscador: el **[portal de documentación](https://aso-computacion-unl.github.io/aso-computacion-admin/)**. Se publica solo en cada merge a `main` y cada lunes (para recoger los cambios de la landing).

**Por dónde empezar:**

1. [PRODUCT.md](PRODUCT.md): para quién es el panel y qué problema resuelve.
2. [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): cómo encajan el panel y el sitio público.
3. [CONTRIBUTING.md](CONTRIBUTING.md): cómo aportar, según su rol.

| Documento | Para qué sirve |
|---|---|
| [README](README.md) | Presentación del proyecto (este documento) |
| [PRODUCT.md](PRODUCT.md) | Para quién es el panel, qué problema resuelve (en inglés) |
| [DESIGN.md](DESIGN.md) | Colores, letras, formas y componentes, y cuándo usar cada uno (en inglés) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Flujo de trabajo, guía por rol (backend, frontend, QA), reglas del código y buenas prácticas para la directiva |
| [Requisitos](docs/portal/requisitos.qmd) | Requisitos funcionales y no funcionales del panel y de la landing, cada uno con dónde se implementa |
| [Referencia de la API](docs/portal/api.qmd) | Los endpoints del panel, con Swagger UI para probarlos desde el portal; la especificación OpenAPI está en [docs/openapi.yaml](docs/openapi.yaml) |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | El sistema completo (panel y sitio público) con diagramas: contexto, contenedores, modelo de datos, inscripciones, foro, publicación, identidades, entornos y CI (en inglés) |
| [docs/REFERENCIA.md](docs/REFERENCIA.md) | Referencia técnica: reglas, contratos y decisiones (en inglés) |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Despliegue en Vercel, Neon y Cloudinary, con la lista de verificación (en inglés) |
| [docs/JOURNEYS.md](docs/JOURNEYS.md) | Recorridos del foro y de las inscripciones, con las decisiones del producto; es la especificación de las pruebas e2e (en inglés) |
| [docs/TESTING.md](docs/TESTING.md) | Cómo corren las pruebas unitarias, de integración y e2e (en inglés) |
| [SECURITY.md](SECURITY.md) | Cómo reportar una vulnerabilidad |

### Editar el portal

El portal se arma con [Quarto](https://quarto.org) a partir de los archivos de este repositorio y de la documentación de [`aso-computacion-landing`](https://github.com/aso-computacion-unl/aso-computacion-landing), que se descarga al construirlo. Para editarlo:

- **Cambiar un texto:** edite el `.md` o `.qmd` correspondiente en un PR, como cualquier otro cambio. La documentación de la landing se edita en su propio repositorio.
- **Agregar una página:** súmela a `render` en `_quarto.yml` (solo se publica lo que está en esa lista) y al menú de navegación del mismo archivo.
- **Verlo en local:** instale Quarto y ejecute `quarto preview` (necesita Git para descargar la documentación de la landing).
- **En cada PR**, el workflow `Docs` valida `docs/openapi.yaml` y construye el portal: falla si una página no se puede generar.

## Licencia

Proyecto de ASO Computación bajo licencia [MIT](LICENSE).
