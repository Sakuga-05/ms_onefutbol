<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It installs `@nestjs/observe`, wires it into `AppModule` and `main.ts`, and writes the app key and secret into `.env`, which every `nest start` script (`start`, `start:dev`, `start:debug`) then loads. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand:

```bash
$ npm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/sdk) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## Posiciones espaciales en vivo

Ejecuta las migraciones TypeORM pendientes antes de arrancar la API. Una posición
guarda coordenadas, momento y una referencia a un jugador, una pelota o ambos; no
guarda el partido. El backend usa `partidoId` solo como contexto de validación y
para emitir eventos Socket.IO. Los jugadores deben tener un contrato activo con
uno de los equipos de un partido `EN PROCESO`, y la pelota, si se envía, debe estar
asignada a ese partido.

Las coordenadas las genera el script Python y las envía obligatoriamente por
Socket.IO al backend; no se generan en el frontend ni mediante un worker de la API.
El backend valida el partido y el jugador, guarda la posición y emite
`posicion_espacial_creada` a los clientes suscritos a la sala de ese partido. No
se necesita `API_TOKEN`.

Instala el cliente Socket.IO de Python y ejecuta el script. Si omites
`--partido-id`, el backend selecciona aleatoriamente cualquier partido `EN PROCESO`
con ambos equipos, un jugador con contrato activo y pelota asignada. Si indicas
`--partido-id`, las posiciones se limitan a ese partido, que debe tener pelota:

```powershell
python -m pip install -r scripts\requirements.txt
python scripts\generar_posiciones.py
```

Con `--partido-id 1` puedes fijar el partido; también puedes fijar el jugador con
`--jugador-id` o asociar la posición a la pelota con `--pelota-id`.
Configura `SOCKET_URL` si el backend no está en `http://localhost:3000`.
El script genera las coordenadas dentro de un campo de 105 × 68 unidades y las
envía mediante el evento `crear_posicion_espacial` cada segundo, indefinidamente.
Detén la generación con `Ctrl+C`. Si necesitas una ejecución limitada, usa
`--count 30`; la opción `--interval` cambia la pausa entre envíos.
En cada envío genera coordenadas independientes para el jugador y la pelota
asignada al partido. El backend guarda ambas posiciones por separado y emite
`posicion_espacial_creada` para cada una; comprueba que las filas de posiciones
incluyan `jugadorId` para el jugador y `pelotaId` para la pelota.

Para el front, carga el historial con `GET /posiciones-espaciales` y conecta Socket.IO al backend.
Emite `subscribe_partido` con `{ partidoId }`; después escucha
`posicion_espacial_creada`, `posicion_espacial_actualizada`,
`posicion_espacial_eliminada`, `anotacion_creada` y `marcador_actualizado`.
La respuesta `partido_subscribed` confirma que se unió a la sala. Envía las
actualizaciones manuales de posición por `PATCH /posiciones-espaciales/:id`; las
coordenadas generadas usan un campo de 105 × 68 unidades.
El historial no queda asociado a un partido; para borrar y emitir el evento de
eliminación, pasa el contexto con `DELETE /posiciones-espaciales/:id?partidoId=...`.
El `partidoId` también es obligatorio en `POST` y `PATCH`, pero solo valida el
contexto y enruta el evento Socket.IO: no forma parte del registro ni de la respuesta.

Al crear una anotación de tipo `GOL`, el marcador del equipo del jugador se
incrementa en la misma transacción y se emite `marcador_actualizado`. Otros tipos
de anotación no cambian el marcador.

## Partidos, pelotas y catálogos de prueba

Crear un partido ahora requiere `pelotaId` de una pelota disponible. Las pelotas
pueden crearse sin partido con `POST /pelotas`; la API las asigna al partido dentro
de la transacción de creación. Ejecuta las migraciones antes de cargar el inventario:

```powershell
node_modules\.bin\typeorm-ts-node-commonjs.cmd migration:run -d typeorm.config.ts
node -r ts-node/register scripts/seed-catalogos.ts
```

El seed es idempotente y crea hasta 10 pelotas disponibles, 10 escenarios y
10 localidades (una asociada a cada escenario), sin duplicar sus registros demo.
Configura primero las variables `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS` y
`DB_NAME` en el entorno o en `.env`.

## Apuestas (HU-GC-11)

Aplica la migración antes de usar las rutas de apuestas:

```powershell
node_modules\.bin\typeorm-ts-node-commonjs.cmd migration:run -d typeorm.config.ts
```

Los partidos programados pueden abrir o cerrar apuestas mediante
`PATCH /partidos/:id` con `{"apuestasAbiertas": true}` para abrir o
`{"apuestasAbiertas": false}` para cerrar. Al iniciar,
finalizar o cancelar el partido, el backend las cierra automáticamente. Solo se
puede apostar antes de la hora de inicio y con `apuestasAbiertas` en `true`.

- `GET /apuestas/disponibles`: partidos abiertos y aún no iniciados.
- `GET /aficionados/me`: perfil activo asociado al correo autenticado.
- `POST /apuestas`: requiere `monto`, `cuota`, `pronostico` (marcador exacto
  `golesLocal-golesVisitante`, por ejemplo `2-1`), `aficionadoId`, `partidoId`
  y `metodoPagoAficionadoId`.
- `GET /apuestas/aficionado/:id`: apuestas de un perfil de aficionado.
- `GET /partidos/:id/apuestas`: apuestas de un partido.
- `PATCH /apuestas/:id`: permite cambiar monto o pronóstico solo antes del inicio;
  la cuota queda fijada al crear la apuesta.
- `DELETE /apuestas/:id`: cancela la apuesta pendiente solo mientras las apuestas
  sigan abiertas y el partido no haya iniciado.

Al finalizar con resultado oficial, el backend liquida las apuestas pendientes
una sola vez: marcador exacto correcto = `GANADA` y pago `monto × cuota`;
incorrecto = `PERDIDA` y pago `0`. Si el partido se cancela, quedan `ANULADA` y
se registra el reembolso del monto. El pago o reembolso se guarda en
`valorLiquidado`; el backend de este proyecto no realiza cargos ni transferencias
reales porque no integra una pasarela financiera. El aficionado recibe eventos
`APUESTA_REGISTRADA` y `APUESTA_LIQUIDADA` mediante `new_notification` tras
suscribirse con `subscribe_aficionado`.

`ms_security` devuelve al guard el correo incluido en el JWT verificado. La API
lo compara, sin distinguir mayúsculas ni espacios externos, con el correo de un
perfil de aficionado activo. Crear una apuesta exige que el `aficionadoId`
enviado coincida con ese perfil; consultar, modificar o cancelar una apuesta
también exige que pertenezca a dicho aficionado. Si la cuenta no tiene un perfil
activo asociado, la solicitud se rechaza con `403 Forbidden`.
Despliega/reinicia `ms_security` con este cambio antes de reiniciar `ms_onefutbol`;
la respuesta anterior de seguridad no incluía el correo y el guard la rechazará.
Para rutas de autoservicio, el guard también permite el acceso cuando el rol no
tiene el permiso explícito, siempre que el JWT sea válido y el correo resuelva a
un aficionado activo. La lista se limita a ver partidos/equipos, obtener el
perfil propio, consultar métodos de pago propios y operar apuestas propias; las
lecturas administrativas siguen bajo los permisos de `ms_security`.
