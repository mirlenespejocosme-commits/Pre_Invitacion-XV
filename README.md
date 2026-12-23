# Pre-Invitación Virtual · XV Años (Pergamino Interactivo)

Pre-invitación con diseño de **pergamino enrollado**, sello de lacre interactivo, encuesta de confirmación de asistencia guardada en **MongoDB**, panel de organizadores y **botón para exportar a Excel (`.xlsx`)**.

## Estructura del proyecto

```text
invitacion-xv/
├── .github/workflows/pages.yml  # Publica automáticamente public/ en GitHub Pages
├── models/
│   └── Confirmacion.js          # Esquema Mongoose para la colección confirmaciones
├── public/                      # Frontend estático (compatible con GitHub Pages)
│   ├── index.html               # Pre-invitación con pergamino + encuesta RSVP
│   ├── admin.html               # Panel de organizadores + botón exportar a Excel
│   ├── css/
│   │   ├── styles.css
│   │   └── admin.css
│   └── js/
│       ├── config.js            # ← Edita aquí nombre, palabras, fecha y backendUrl
│       ├── app.js
│       └── admin.js
├── .env.example
├── package.json
└── server.js                    # Backend Express + MongoDB + ExcelJS
```

## 1. Personalizar los textos

Edita únicamente [`public/js/config.js`](public/js/config.js):

- `nombreQuinceanera`: nombre de tu hermana
- `palabrasPrincipales` y `palabrasSecundarias`: el mensaje de la pre-invitación
- `fechaTexto`, `lugarTexto`, `horaTexto`
- `backendUrl`: déjalo vacío `''` para probar en local; pon la URL de Render/Railway cuando lo publiques

## 2. Probar en local con tu MongoDB

1. Asegúrate de tener MongoDB corriendo en tu Mac (el mismo que usas con `mongosh` y MongoDB Compass).
2. Instala las dependencias y arranca el servidor:
   ```bash
   npm install
   npm start
   ```
3. Abre en tu navegador:
   - **Pre-invitación:** `http://localhost:3000`
   - **Panel de organizadores:** `http://localhost:3000/admin` (clave inicial: `xv2026`, editable en `.env`)
4. Para ver los datos en `mongosh` o MongoDB Compass:
   ```js
   use invitacionXV
   db.confirmaciones.find().pretty()
   ```

## 3. Publicar en GitHub y en internet

> **Importante:** GitHub Pages solo aloja archivos estáticos (HTML/CSS/JS). No puede conectarse directamente al MongoDB local de tu MacBook porque tus invitados abrirán el enlace desde sus celulares en internet.

Para que funcione para todos tus invitados gratis:

1. **Base de datos en la nube:** Crea un cluster gratuito en **MongoDB Atlas** y copia la cadena de conexión `mongodb+srv://...`.
2. **Backend (API + Excel):** Sube este mismo repositorio a GitHub y despliega `server.js` en **Render** o **Railway** con las variables de entorno:
   - `MONGODB_URI`: tu cadena de MongoDB Atlas
   - `ADMIN_KEY`: una clave secreta para tu familia
   - `CORS_ORIGIN`: `https://TU_USUARIO.github.io`
3. **Frontend en GitHub Pages:**
   - Copia la URL pública que te dé Render/Railway en `backendUrl` dentro de `public/js/config.js`.
   - Haz push a la rama `main`. El archivo `.github/workflows/pages.yml` publicará automáticamente la carpeta `public/` en **Settings → Pages → GitHub Actions**.

Mientras no configures `backendUrl`, la página sigue funcionando en **modo vista previa** guardando las pruebas en el navegador para que puedas mostrar el diseño en GitHub Pages desde el primer día.
