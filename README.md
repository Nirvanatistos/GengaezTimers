# Gengaez Timers

Cronómetros de carrera para Gengaez Productions. La aplicación mantiene el tiempo en Windows y lo comparte con el panel de control y las fuentes de la transmisión.

![Panel de control con seis participantes](source-code/docs/panel.png)

## Instalar, abrir y desinstalar

1. Ejecuta **dist/GengaezTimers-Setup.exe** y sigue el asistente en español. Es una instalación por usuario sin permisos de administrador.
2. Busca **Gengaez Timers** en Inicio. Se abrirá el panel en el navegador. Mantén abierta la consola durante el evento. Pulsa **Ctrl+C** en esa ventana para cerrar el servidor.
3. Para desinstalar, cierra el servidor y elige **Desinstalar Gengaez Timers** en Inicio o en **Configuración de Windows → Aplicaciones instaladas**. Se conservan tus ajustes y sonidos.

Para controlar desde otro dispositivo, cierra el servidor y abre **Gengaez Timers - Red local** desde Inicio. Conecta ambos dispositivos a la misma red y copia el enlace de control desde **Transmisión**. Si Windows pregunta, habilita el acceso en redes privadas. Trata ese enlace como una contraseña. Se genera uno nuevo al reiniciar el servidor.

## Preparar una carrera

1. En **Configuración**, elige la cantidad de participantes y el tema. Puedes sumar personas con **Añadir** y retirarlas desde sus ajustes.
2. En **Ajustes** de cada participante, escribe su nick y elige el sentido. El inicio regresivo se escribe en segundos, por ejemplo 90 para un minuto y medio. El cronómetro sigue bajo cero.
3. Define el aspecto general y las excepciones en cada tarjeta. Arrastra la barra de tamaño. Por defecto se muestran dos decimales, que equivalen a centésimas. Selecciona tres para milésimas.
4. Configura atajos como **Ctrl+Shift+F8**. Los atajos globales de Windows funcionan con otra aplicación al frente. El panel indica cuando Windows no puede registrar una combinación. Las teclas se asignan al PC que ejecuta el programa.
5. Pulsa **Iniciar todos**. Puedes pausar un participante y reanudarlo sin afectar al resto. **Detener** congela la marca y pide confirmación. Al confirmar se asigna el siguiente puesto. Si dejas el cronómetro detenido, podrás reanudarlo o reiniciarlo. **Reiniciar todos** limpia la clasificación.

## Transmitir

- En OBS, crea una fuente **Navegador** por participante y pega **Copiar URL OBS**. Ajusta el tamaño de la fuente y colócala donde quieras. Prueba 800 × 220 como punto de partida.
- Crea una fuente Navegador adicional con el enlace de **Anuncios** para mostrar puestos en orden de confirmación. Puedes empezar con 1280 × 720. Mantén activa esta fuente durante la carrera y evita que se recargue al cambiar de escena. Los anuncios se reproducen uno por uno y aparecen solo en esa fuente.
- En **Transmisión**, sube un MP3, WAV u otro formato compatible con el navegador para el inicio o para un número de puesto. La fuente de anuncios reproduce ese sonido hasta 4,5 segundos. Si OBS controla el audio de la fuente, revisa su canal en el mezclador.
- En TikTok LIVE Studio, donde la instalación disponga de una fuente de enlace web, usa esos mismos enlaces. Si OBS se ejecuta en otro equipo, abre la modalidad de red local y sustituye 127.0.0.1 por la dirección del PC que lleva el cronometraje.
- **Anclar ventana** mantiene arriba la ventana del navegador que contiene el panel. Pulsa **Desanclar ventana** para devolverla a su orden normal.

## Personalizar el arranque

Reemplaza **wwwroot/assets/splash.png** por tu PNG, con transparencia si quieres. Se muestra al abrir el panel por primera vez en una pestaña. Los ajustes y sonidos se guardan en **%LOCALAPPDATA%\GengaezTimers**. Cada inicio del programa prepara una carrera nueva.

## Código y publicación

La opción elegida es **C#/.NET con panel HTML, CSS y JavaScript**. Un HTML suelto sería práctico para una demo compartida en una pestaña. Un servidor local permite compartir el reloj con OBS y el teléfono, y el ejecutable registra los atajos de Windows. Una segunda opción sería un servidor Node.js con un componente nativo para los atajos.

Con el SDK .NET 8 e Inno Setup 6, compila el instalador desde la raíz del proyecto.

```powershell
powershell -ExecutionPolicy Bypass -File ./source-code/build-installer.ps1
```

Crea el repositorio de GitHub, sube el código y publica etiquetas como **v0.1.0** y **v0.1.1**. El flujo de Actions empaqueta Windows x64 con el runtime incluido, escribe el repositorio de origen en **github-repo.txt** y publica el instalador y el ZIP en cada GitHub Release. Las versiones anteriores se descargan desde **Releases**. Para abrir una copia antigua sin redirigir a la instalación activa, ejecútala con **--ignore-installed**.

Al abrir el panel desde el PC, se consulta si hay una versión mayor. Cuando aparece **Actualizar**, reinicia la carrera y confirma. La aplicación descarga y verifica el SHA-256 publicado por GitHub, instala en una carpeta nueva y vuelve a abrir el panel. Para probar este flujo completo se necesitan dos Releases en el repositorio real.

[Historial de cambios](CHANGELOG.md)
