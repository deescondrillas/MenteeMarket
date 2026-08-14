<!-- v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code -->

# Puesta en marcha

Son cuatro pasos: Google, Supabase, la base de datos y el deploy. Toma unos
20 minutos la primera vez.

---

## 1. Cliente de OAuth en Google

1. Entra a <https://console.cloud.google.com/apis/credentials> y crea un
   proyecto (o usa uno existente).
2. **Configurar pantalla de consentimiento** → tipo **Externo** → llena
   nombre de la app y correo de soporte.
3. **Crear credenciales → ID de cliente de OAuth → Aplicación web**.
4. En **URI de redireccionamiento autorizados** pon exactamente:

   ```
   https://<TU-REF>.supabase.co/auth/v1/callback
   ```

   `<TU-REF>` es el identificador del proyecto de Supabase (aparece en la URL
   del dashboard). Es la única URI que hace falta: Google siempre regresa a
   Supabase, y Supabase regresa a tu app.
5. Guarda el **Client ID** y el **Client secret**.

## 2. Proyecto de Supabase

1. Crea el proyecto en <https://supabase.com/dashboard>.
2. **Authentication → Providers → Google**: actívalo y pega el Client ID y el
   Client secret del paso anterior.
3. **Authentication → URL Configuration**:
   - **Site URL**: `https://<TU-USUARIO>.github.io/MenteeMarket/`
   - **Redirect URLs**: agrega esa misma, y además
     `http://localhost:5173/MenteeMarket/` para poder trabajar en local.
4. **Project Settings → API**: copia la **Project URL** y la **anon public
   key**.

> La anon key viaja en el bundle del navegador y eso está bien: lo que
> protege los teléfonos de los Mentees es el RLS de Postgres, no el secreto
> de esa llave. Nunca pongas aquí la `service_role`.

## 3. Base de datos

En **SQL Editor**, corre **todos** los archivos de `supabase/migrations/`
**en orden**, uno por uno. Si falta uno, la app compila igual pero la parte
que depende de ese archivo falla en pantalla con "Algo salió mal":

| Archivo | Que deja instalado |
|---|---|
| `0001_schema.sql` | Tablas, restricciones e índices |
| `0002_rls.sql` | `is_tec()`, alta automática del Peer, RLS y permisos |
| `0003_matching.sql` | Cruce automático y los RPC de publicar / cerrar / rechazar |
| `0004_views.sql` | Las tres vistas que lee la app |
| `0005_community.sql` | Comunidad en Peers y Mentees, y `create_listing` con comunidad |
| `0006_listing_edit_flag.sql` | Los RPC de editar / eliminar / reportar y los reportes |

Con el CLI de Supabase es un solo comando:

```bash
supabase link --project-ref <TU-REF>
supabase db push
```

### Comprobación rápida

En el SQL Editor:

```sql
select tablename, rowsecurity from pg_tables
 where schemaname = 'public' order by tablename;
```

Las seis tablas (`listing_flags`, `listings`, `matches`, `mentees`,
`notifications`, `peers`) deben traer `rowsecurity = true`. Si alguna sale en `false`, algo
fallo y hay que volver a correr `0002_rls.sql`.

Y que estén los RPC que usa la app:

```sql
select proname from pg_proc
 where pronamespace = 'public'::regnamespace
   and proname in ('create_listing', 'close_match', 'reject_match',
                   'set_my_phone', 'set_my_community',
                   'update_listing', 'delete_listing', 'flag_listing')
 order by proname;
```

Deben salir los ocho. Si faltan `update_listing`, `delete_listing` o
`flag_listing`, es que no se corrió `0006_listing_edit_flag.sql`: editar o
eliminar una publicación va a fallar con "Algo salió mal".

### Realtime

`0002_rls.sql` ya agrega `listings` y `notifications` a la publicación
`supabase_realtime`. Verifícalo en **Database → Replication**; si no
aparecen, actívalas ahí con el interruptor.

## 4. Correr la app

```bash
cp .env.example .env     # y llena las dos variables del paso 2.4
npm install
npm run dev              # http://localhost:5173/MenteeMarket/
```

## 5. Publicar en GitHub Pages

1. **Settings → Pages → Source: GitHub Actions**.
2. **Settings → Secrets and variables → Actions → New repository secret**,
   dos veces:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` [public]
3. Haz push a `main`. El workflow de `.github/workflows/deploy.yml` compila y
   publica.

Si el repo se llama distinto a `MenteeMarket`, cambia `base` en
`vite.config.js` y las URLs de Supabase del paso 2.3 para que coincidan.

---

## Probar la base sin tocar Supabase

```bash
npm run test:db
```

Levanta un Postgres desechable, aplica las migraciones y corre las pruebas
de `supabase/tests/`: los flujos completos y la seguridad. Necesita
`postgresql@14` o más nuevo instalado (`brew install postgresql@14`).

## Si algo falla

| Síntoma | Causa casi siempre |
|---|---|
| `redirect_uri_mismatch` de Google | La URI del paso 1.4 no es idéntica a la de Supabase |
| Entra y rebota al login | El correo no es `@tec.mx`, o falta la URL en Redirect URLs |
| `Database error saving new user` | Es correcto: el trigger rechazó un correo que no es `@tec.mx` |
| El market sale vacío estando bien logueado | Faltan las migraciones, o `0004_views.sql` no corrió |
| Los chips no cambian de color solos | Realtime apagado para `listings` (paso 3, Realtime) |
| `Falta configurar Supabase` en pantalla | No existe `.env`, o el deploy no trae los secrets |


# Siguientes pasos
- Colocar un disclaimer al inicio sobre el uso de datos sensibles
