<!-- v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code -->

# MenteeMarket

En el día 0 del semestre a cada Peer se le asignaron sus Mentees. Días
después la administración movió las asignaciones, y quedaron dos problemas
al mismo tiempo: Peers con un Mentee asignado que no tienen cómo
contactarlo, y Peers con el teléfono de un Mentee que ya no les toca.

MenteeMarket es el lugar donde esas dos mitades se encuentran.

## Cómo funciona

Dos columnas. En **Contactos solicitados** publicas al Mentee que tienes
asignado pero no puedes contactar. En **Contactos disponibles** publicas al
Mentee cuyo teléfono tienes pero ya no te toca. Cada chip lleva la matrícula
en negritas y el nombre debajo; al tocarlo se abren todos los datos.

Cuando la misma matrícula aparece en las dos columnas, **los dos chips
cambian de color y los dos Peers reciben una notificación** con los datos
del otro. Se pasan el contacto por WhatsApp, fuera de la app, y cualquiera
de los dos cierra la interacción con **Ya recibí los datos**.

En **Mis Mentees** queda la historia de cada Mentee cuyo contacto has
solicitado. Esos chips no desaparecen nunca: se ponen azules y muestran el
teléfono en cuanto alguien lo comparte. Si el dato resultó estar mal, **El
dato es incorrecto** retira la publicación del market, notifica al Peer que
la publicó y deja tu chip otra vez como "Pendiente".

El **buscador** del market sirve aunque no hayas publicado nada: buscas una
matrícula y, si ya está ahí, le das a *Compartir contacto* o a *Solicitar
contacto* sin llenar el formulario completo. Es la misma publicación de siempre, así que
cruza y notifica igual.

## Quién puede entrar

Solo cuentas **@tec.mx**, con Google. Aquí se manejan teléfonos de Mentees
reales, y el candado no está en el cliente: está en Postgres.

- Un correo que no sea `@tec.mx` no alcanza a crear cuenta — lo rechaza un
  trigger sobre `auth.users`.
- Toda tabla trae RLS. Sin una sesión `@tec.mx` válida, cada consulta
  regresa cero renglones, teléfonos incluidos.
- Nadie escribe directo en las tablas: publicar, cerrar y rechazar pasan por
  funciones que verifican quién llama.
- No existe ninguna política de DELETE. Nada se borra nunca.
- Tu matrícula y tu nombre salen de tu cuenta de Google y no son editables,
  así que nadie puede publicar en nombre de otro.

Los detalles están en `supabase/migrations/0002_rls.sql`, y las pruebas que
lo comprueban en `supabase/tests/02_security.sql`.

## Estructura

```
src/
  components/<Nombre>/<Nombre>.jsx + .css   una carpeta por componente
  hooks/          useAuth, useMarket, useNotifications, useRealtime
  services/       auth, listings, notifications
  lib/supabase.js cliente y traducción de errores
  styles/         index.css (tokens) + theme.css (chrome de la app)
supabase/
  migrations/     0001 esquema, 0002 seguridad, 0003 cruce, 0004 vistas
  tests/          flujos y seguridad, contra un Postgres desechable
```

La UI hereda el sistema de `../checklist`: los mismos tokens, la misma
escalera de breakpoints (430 / 768 / 1024, mobile first) y la misma receta
de tarjeta con borde de 2px que no se mueve al cambiar de estado.

## Comandos

```bash
npm run dev       # servidor local
npm run build     # compilar
npm run lint      # eslint
npm run test:db   # migraciones + pruebas contra un Postgres desechable
```

Para configurar Google, Supabase y el deploy: **[SETUP.md](SETUP.md)**.
