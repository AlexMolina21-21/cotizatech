# CotizaTech

Sistema web de gestión de inventario y generación de cotizaciones.

## Tecnologías

- HTML, CSS y JavaScript
- Node.js
- PostgreSQL
- Vercel
- bcryptjs para protección de contraseñas
- pdf-lib para documentos PDF
- fflate para generar archivos Excel

## Estructura

- `public/`: interfaz web.
- `api/`: funciones del servidor.
- `lib/`: conexión a PostgreSQL y autenticación.
- `db/`: estructura de la base de datos.

## Funcionalidades

- Inicio y cierre de sesión.
- Administración del inventario.
- Búsqueda de equipos.
- Carrito de cotización.
- Descuento automático del stock.
- Historial de cotizaciones.
- Generación de documentos PDF internos.
- Exportación de cotizaciones a Excel.

## Variables de entorno

Configurar en Vercel:

- `DATABASE_URL`: conexión a PostgreSQL.
- `AUTH_SECRET`: clave secreta para las sesiones (mínimo 32 caracteres).
- `SETUP_KEY`: clave privada para inicializar la base de datos.
- `ADMIN_EMAIL`: correo del administrador.
- `ADMIN_PASSWORD`: contraseña del administrador.
- `APP_TIMEZONE`: zona horaria, por ejemplo `America/Guayaquil`.

## Inicialización

1. Crear una base de datos PostgreSQL.
2. Configurar las variables de entorno en Vercel.
3. Desplegar el proyecto.
4. Inicializar la base de datos mediante `/api/setup`.
5. Comprobar que la configuración haya finalizado correctamente.
6. Retirar `SETUP_KEY` y volver a desplegar.

## Acceso

El administrador utiliza el correo y la contraseña configurados mediante las variables de entorno.

## Despliegue

El proyecto está preparado para desplegarse en Vercel mediante un repositorio de GitHub.
