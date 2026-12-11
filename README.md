# SMART MONEY — proyecto Android inicial

Este paquete contiene un prototipo funcional de interfaz financiera para Android.

## Qué incluye
- Registro de ingresos y gastos.
- Registro de tarjetas usando únicamente últimos 4 dígitos, límites, saldo, corte y fecha límite.
- Registro de compras y cálculo de utilización.
- Registro y orden de deudas por tasa (método avalancha).
- Retos de ahorro de $10,000 a $100,000 con abonos diarios/semanales y fechas marcadas.
- Estimador de gastos hormiga.
- Lista educativa de hábitos para fortalecer el historial crediticio.

## Importante
Este entorno no dispone de Android SDK/Gradle para compilar y firmar un APK. Por eso se entrega el proyecto fuente, no un APK instalable.
Además, la opción de nube aún no está conectada: requiere crear un proyecto Firebase, configurar autenticación y base de datos, y añadir sus archivos/credenciales. En este prototipo los datos se guardan localmente en el dispositivo mediante almacenamiento del navegador (localStorage).

## Cómo generar el APK
1. Abre la carpeta del proyecto en Android Studio.
2. Espera la sincronización de Gradle e instala Android SDK 35 si Android Studio lo solicita.
3. Usa Build > Build Bundle(s) / APK(s) > Build APK(s).
4. Para distribuirlo, crea una firma propia desde Build > Generate Signed Bundle / APK.

No introduzcas números completos de tarjeta, CVV, NIP ni contraseñas bancarias. La aplicación no consulta el buró de crédito ni predice el puntaje real.

## Cambios visuales de esta revisión
- Menú principal trasladado a la parte superior y fijado al desplazarse.
- Fondo espacial con planeta holográfico giratorio, líneas orbitales y transparencia. Es una animación CSS 3D ligera (no un archivo de vídeo), para funcionar sin conexión y sin consumir datos.

## Estado de compilación
No se pudo producir un APK instalable en este entorno porque no hay Android SDK ni Gradle instalados. El proyecto sí está preparado para abrirse y compilarse en Android Studio.

## Fondo visual actualizado
Se integró la imagen holográfica proporcionada como fondo, con desenfoque, transparencia y rotación lenta. El movimiento es una animación CSS local; no requiere conexión ni video externo.

## Compilar sin Android Studio (GitHub Actions)
Sube esta carpeta a un repositorio de GitHub. El workflow `.github/workflows/build-apk.yml` compila el APK (debug, instalable) y lo deja en Actions > Build APK > Artifacts > SmartMoney-apk.
