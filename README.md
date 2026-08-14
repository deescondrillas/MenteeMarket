<!-- v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code -->

# MenteeMarket

En el dia 0 del semestre a cada Peer se le asignaron sus Mentees. Dias
despues la administracion movio las asignaciones, y quedaron dos problemas
al mismo tiempo: Peers con un Mentee asignado que no tienen como
contactarlo, y Peers con el telefono de un Mentee que ya no les toca.

MenteeMarket es el lugar donde esas dos mitades se encuentran.

## Como funciona

Dos columnas. En **Se buscan** publicas al Mentee que es tuyo pero no puedes
contactar. En **Se ofrecen** publicas al Mentee cuyo telefono tienes pero ya
no te toca. Cada chip lleva la matricula en negritas y el nombre debajo; al
tocarlo se abren todos los datos.

Cuando la misma matricula aparece en las dos columnas, **los dos chips
cambian de color y los dos Peers reciben una notificacion** con los datos
del otro. Se pasan el contacto por WhatsApp, fuera de la app, y cualquiera
de los dos cierra la interaccion con **Ya tengo los datos**.

En **Mis mentees** queda la historia de cada Mentee que has pedido. Esos
chips no desaparecen nunca: se ponen azules y muestran el telefono cuando
alguien lo ofrece. Si el dato resulto estar mal, **El dato no servia**
retira la oferta del market, le avisa al Peer que la publico y deja tu chip
otra vez como "sigo buscando".

El **buscador** del market sirve aunque no hayas publicado nada: buscas una
matricula y, si ya esta ahi, le das a *Tengo su telefono* o a *Es mio* sin
llenar el formulario completo. Es la misma publicacion de siempre, asi que
cruza y notifica igual.

## Quien puede entrar

Solo cuentas **@tec.mx**, con Google. Aqui se manejan telefonos de Mentees
reales, y el candado no esta en el cliente: esta en Postgres.

- Un correo que no sea `@tec.mx` no alcanza a crear cuenta — lo rechaza un
  trigger sobre `auth.users`.
- Toda tabla trae RLS. Sin una sesion `@tec.mx` valida, cada consulta
  regresa cero renglones, telefonos incluidos.
- Nadie escribe directo en las tablas: publicar, cerrar y rechazar pasan por
  funciones que verifican quien llama.
- No existe ninguna politica de DELETE. Nada se borra nunca.
- Tu matricula y tu nombre salen de tu cuenta de Google y no son editables,
  asi que nadie puede publicar en nombre de otro.

Los detalles estan en `supabase/migrations/0002_rls.sql`, y las pruebas que
lo comprueban en `supabase/tests/02_security.sql`.

## Estructura

```
src/
  components/<Nombre>/<Nombre>.jsx + .css   una carpeta por componente
  hooks/          useAuth, useMarket, useNotifications, useRealtime
  services/       auth, listings, notifications
  lib/supabase.js cliente y traduccion de errores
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
