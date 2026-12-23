# SMART MONEY — actualización del resumen financiero

Proyecto Android WebView con interfaz futurista JARVIS, menú hamburguesa Glassmorphism y partículas aqua marinas rebotando sin líneas de conexión.

## Actualizaciones de esta versión
- Resumen de tarjetas: nombre, últimos 4 dígitos enmascarados y fecha recomendada de pago (3 días antes de la fecha límite registrada).
- Meta de ahorro: monto acumulado frente al objetivo, barra de progreso y porcentaje completado.
- Últimas cinco compras: concepto, tarjeta, fecha e importe.
- Próximos vencimientos: nombre de tarjeta/deuda, últimos cuatro dígitos cuando aplica, fecha y pago mínimo registrado.
- Score crediticio mensual: permite guardar un puntaje entre 400 y 800 por mes; el resumen muestra el registro más reciente en una barra proporcional al rango 400–800 y conserva el historial mensual.
- Se conserva el registro de ingresos, gastos, tarjetas, compras, deudas, ahorro y gastos hormiga.
- Fondo con partículas aqua marinas independientes que rebotan en los bordes, sin líneas entre ellas.

## Notas importantes
- La fecha recomendada se calcula como tres días naturales antes de la fecha límite registrada. Es un recordatorio orientativo; la fecha límite oficial del banco siempre prevalece.
- En próximos vencimientos se muestra el pago mínimo que el usuario registró. Para saber el importe necesario para evitar intereses, debe consultarse el estado de cuenta y registrar el monto correspondiente.
- El score es un dato introducido manualmente por el usuario; la aplicación no consulta el buró ni calcula un puntaje real.
- Esta versión guarda datos localmente en el dispositivo. La sincronización en nube aún no está configurada.
- Nunca introduzcas número completo de tarjeta, CVV, NIP ni contraseñas bancarias. Se usan solamente los últimos cuatro dígitos.

## Compilar APK

### APK de depuración instalable

Se requiere Java 17 y Android SDK Platform 35 (Android Build Tools 35.0.0). El wrapper descarga Gradle 8.9 con verificación SHA-256; no es necesario instalar Gradle por separado.

- **Linux/macOS:** `./gradlew assembleDebug`
- **Windows:** `gradlew.bat assembleDebug`

El APK se genera en `app/build/outputs/apk/debug/app-debug.apk`. Es un APK de depuración firmado automáticamente con una clave de depuración, listo para instalar en un dispositivo de prueba. Si Android bloquea la instalación, habilita la instalación de aplicaciones desde esa fuente.

### Compilación automática

El flujo de GitHub Actions `.github/workflows/build-apk.yml` compila el APK en cada push a una rama o pull request a `main`, y también puede iniciarse manualmente desde **Actions > Build Android APK > Run workflow**. Descarga `smart-money-debug-apk` en los artefactos de la ejecución completada.

### APK de distribución

Para publicar la aplicación, genera un APK de lanzamiento firmado con una clave de firma propia desde Android Studio (**Build > Generate Signed Bundle / APK**). No distribuyas un APK de depuración como versión final ni compartas la clave privada de firma.

## Actualización del módulo de tarjetas
- El campo principal ahora es **crédito disponible**; el límite total se conserva fijo y el crédito utilizado se calcula como límite menos disponible.
- Se eliminó el campo de pago mínimo del formulario de tarjetas.
- Compras de 1 a 12 meses: el importe capturado es la mensualidad; la app calcula el total y descuenta ese total del crédito disponible.
- Nuevo formulario **Pagar tarjetas** con abono general o selección de mensualidad de una compra a plazos (p. ej., pago 1 de 3). Los pagos registrados aumentan el crédito disponible.
- Resumen de tarjetas con barra dinámica de crédito utilizado, fechas de corte y pago, y botón **Actualizar tarjeta**.
- Migración local de datos antiguos: el campo anterior `balance` se interpreta como crédito utilizado y se convierte a crédito disponible (`límite - balance`).

Los registros siguen guardándose localmente en este prototipo; no hay sincronización cloud conectada todavía.

## Icono de la aplicación
Se configuró la imagen proporcionada como icono de inicio de SMART MONEY, con recursos para distintas densidades y soporte de icono adaptable de Android. El icono aparecerá en el launcher cuando se compile e instale el APK.

## Actualización de retos de ahorro
- Meta libre definida por el usuario.
- Plazos de 1 a 24 meses.
- Frecuencias diaria, semanal, quincenal y anual.
- Al completar la meta, el reto se archiva con monto, fecha de inicio y fecha de finalización.
- Historial filtrable por año y mes de finalización.

## Notificación al completar ahorro
Al registrar un abono que alcanza o supera la meta, Android muestra una notificación local titulada “¡Reto de ahorro completado!”, además del aviso dentro de la aplicación. En Android 13 o posterior se solicita permiso para notificaciones; si se deniega, Android no mostrará el aviso del sistema.

## Panel financiero: balance acumulado y totales mensuales
- El balance neto registrado se calcula acumulando todos los ingresos menos todos los gastos y pagos de tarjetas y deudas registrados, desde el historial completo.
- Los ingresos y gastos del panel se calculan solo con operaciones del mes actual. Al cambiar el mes, las cifras mensuales comienzan de nuevo automáticamente; los movimientos anteriores permanecen en el historial.
- Los pagos de tarjetas y deudas se contabilizan como gastos en el mes de su fecha de pago.
- Las compras con tarjeta no se descuentan como gasto en el momento de compra; el efectivo se refleja cuando se registra el pago de la tarjeta, evitando duplicar el gasto.
