# Gengaez Timers

Cronómetros de carrera para Gengaez Productions. La aplicación mantiene el tiempo en Windows y lo comparte con el panel de control y las fuentes de la transmisión.

![Panel de control con seis participantes](source-code/docs/panel.png)

## Instalar, abrir y desinstalar

1. Ejecuta **dist/GengaezTimers-Setup.exe** y sigue el asistente en español. Es una instalación por usuario sin permisos de administrador.
2. Busca **Gengaez Timers** en Inicio. Se abrirá el panel en el navegador. Mantén abierta la consola durante el evento. Pulsa **Ctrl+C** en esa ventana para cerrar el servidor.
3. Para desinstalar, elige **Desinstalar Gengaez Timers** en Inicio o en **Configuración de Windows → Aplicaciones instaladas**. La desinstalación cierra el programa y elimina los archivos de instalación y actualización. Puedes elegir si quieres conservar o borrar tus ajustes, sonidos y logo.

Para controlar desde otro dispositivo, cierra el servidor y abre **Gengaez Timers - Red local** desde Inicio. Conecta ambos dispositivos a la misma red y copia el enlace de control desde **Transmisión**. Si Windows pregunta, habilita el acceso en redes privadas. Trata ese enlace como una contraseña. Se genera uno nuevo al reiniciar el servidor.

Desde **Ayuda** en el panel puedes abrir la guía visual con capturas numeradas de los controles. [Ver un ejemplo de las marcas](source-code/wwwroot/assets/guia/confirmar.webp).

## Preparar una carrera

1. En **Configuración**, elige la cantidad de participantes y uno de los diez temas. Añade personas con **Añadir** y retíralas con la **×** de su tarjeta. El panel pide confirmación.
2. Haz doble clic en el nombre para editarlo. Arrástralo hacia la izquierda, el centro o la derecha de su fila para alinearlo. También puedes cambiar la alineación y el sentido del cronómetro en **Ajustes**. El inicio regresivo se escribe en segundos, por ejemplo 90 para un minuto y medio. El cronómetro sigue bajo cero.
3. Define el aspecto general y las excepciones en cada tarjeta. Arrastra la barra de tamaño. Por defecto se usa un verde pastel y la marca final queda en amarillo. El formato inicial muestra horas, minutos y segundos enteros. Puedes elegir dos decimales para centésimas o tres para milésimas y usar cualquiera de las diez tipografías.
4. Configura atajos como **Ctrl+Shift+F8**. Los atajos globales de Windows funcionan con otra aplicación al frente. El panel indica cuando Windows no puede registrar una combinación. Las teclas se asignan al PC que ejecuta el programa.
5. Pulsa **Iniciar todos**. El estado [En carrera](source-code/docs/en-carrera.png) aparece centrado en las tarjetas activas. Puedes pausar un participante y reanudarlo sin afectar al resto. **Detener** congela la marca y pide confirmación. Al confirmar se asigna el siguiente puesto. Las tarjetas del panel muestran del **1° lugar** al **8° lugar**, según el orden de confirmación, centrado debajo de los controles de cada tarjeta. [Ver los lugares en el panel](source-code/docs/puestos.png). Si dejas el cronómetro detenido, podrás reanudarlo o reiniciarlo. **Reiniciar todos** devuelve los cronómetros a su inicio y limpia la clasificación. **Vaciar participantes** elimina los cronómetros, tiempos y puestos tras pedir confirmación. Usa **Añadir** para empezar una lista nueva. Los nombres automáticos vuelven a comenzar en **Participante 1**. Las URL de OBS de los participantes anteriores dejan de funcionar.

En **Configuración**, usa **Alineación general de nombres** para elegir izquierda, centro o derecha. Los participantes nuevos heredan esa opción, con el centro como valor inicial. Los nombres con una posición propia la conservan. En sus **Ajustes** puedes seleccionar **Usar alineación general**. [Ver dónde se configura](source-code/docs/alineacion-general.png).

Las tarjetas ajustan su tamaño al espacio disponible. Si ya no caben con controles legibles, usa las flechas junto a **Participantes**. Los controles generales siguen actuando sobre todos los participantes, incluidos los de otras páginas.

## Gestionar un evento

- **Corregir una llegada.** En la tarjeta de un participante finalizado, pulsa [**Deshacer llegada**](source-code/docs/deshacer-llegada.png). Su cronómetro vuelve a correr y se actualizan los lugares posteriores y los anuncios pendientes de OBS.
- **Abandono y ausencia.** En **Ajustes**, marca **Ausencia (DNS)** antes de iniciar el cronómetro o **Abandono (DNF)** después del inicio. Ambos estados dejan al participante fuera de la clasificación.
- **Resultados guardados.** Cuando todos quedan finalizados, ausentes o retirados, el resultado se guarda en **Eventos → Resultados**. Puedes consultarlo o exportarlo a CSV. Si deshaces una llegada de esa carrera, el resultado vuelve a quedar abierto hasta que todos tengan un estado final. [Ver resultados guardados](source-code/docs/resultados.png).
- **Plantillas.** En **Eventos → Plantillas**, ponle un nombre a la configuración actual y guárdala. Incluye lista, atajos, aspecto y diseño de anuncios. Cargarla reemplaza la lista y genera nuevos enlaces de OBS. Los archivos de sonido siguen siendo los configurados en Transmisión. [Ver plantillas de evento](source-code/docs/plantillas.png).

## Transmitir

- En OBS, crea una fuente **Navegador** por participante y pega **Copiar URL OBS**. Ajusta el tamaño de la fuente y colócala donde quieras. Prueba 800 × 220 como punto de partida.
- Crea una fuente Navegador adicional con el enlace de **Anuncios** para mostrar puestos en orden de confirmación. Puedes empezar con 1280 × 720. Mantén activa esta fuente durante la carrera y evita que se recargue al cambiar de escena. Los anuncios se reproducen uno por uno y aparecen solo en esa fuente.
- En **Transmisión**, sube un MP3, WAV u otro formato compatible con el navegador para el inicio o para un número de puesto. La fuente de anuncios reproduce ese sonido hasta 4,5 segundos. Si OBS controla el audio de la fuente, revisa su canal en el mezclador.
- En TikTok LIVE Studio usa el enlace HTTPS de **Transmisión → TikTok LIVE Studio**. Si OBS se ejecuta en otro equipo, abre la modalidad de red local y sustituye 127.0.0.1 por la dirección del PC que lleva el cronometraje.
- **Anclar** mantiene arriba la ventana del navegador que contiene el panel. Pulsa **Desanclar** para devolverla a su orden normal.

### Enlace HTTPS para TikTok LIVE Studio

Al abrir Gengaez Timers, el programa comprueba el enlace HTTPS antes de mostrar el panel. Si Cloudflare no responde, puedes reintentar desde la tarjeta. En cada tarjeta, pulsa **Copiar URL OBS** y pega ese enlace en OBS o en **Añadir enlace** de LIVE Studio. El dominio temporal cambia cuando se abre un túnel nuevo. Quien tenga el enlace puede ver los nombres y cronómetros mientras esté activo. Pulsa **Cerrar enlace** para terminar el acceso.

El programa consulta las versiones de GitHub al abrirse y periódicamente. Si encuentra una nueva, la descarga, verifica e instala por sí solo cuando los cronómetros están en **Listo** y el enlace HTTPS está cerrado.

## Diseñar el anuncio de llegada

Abre **Transmisión → Diseñar anuncio**. Elige Campeonato, Neón o Editorial y cambia la tipografía. Arrastra el puesto, el nombre o el tiempo en la vista previa. Los campos X e Y permiten ajustar la posición con precisión. Pulsa **Reproducir** para ver la entrada animada y **Guardar** para usar el diseño en la fuente de anuncios. El lienzo mantiene la proporción 16:9 de 1280 × 720 y las llegadas siguen saliendo en orden de confirmación.

![Editor de anuncios](source-code/docs/editor-anuncio.png)

![Anuncio de llegada en la fuente de OBS](source-code/docs/anuncio-obs.png)

## Personalizar el logo y el arranque

El programa incluye el logo de Gengaez Productions en el encabezado y en la [pantalla de arranque](source-code/docs/splash.png). Se ajusta a cada espacio y conserva su transparencia.

Para personalizarlo, guarda **logo.png** en **%LOCALAPPDATA%\GengaezTimers** y recarga el panel. Para usar una imagen distinta al abrir el panel, guarda **splash.png** en la misma carpeta. Si ya personalizaste el splash en **wwwroot/assets/splash.png**, el programa sigue reconociendo esa imagen. El splash se muestra una vez por pestaña.

## Código y publicación

La opción elegida es **C#/.NET con panel HTML, CSS y JavaScript**. Un HTML suelto sería práctico para una demo compartida en una pestaña. Un servidor local permite compartir el reloj con OBS y el teléfono, y el ejecutable registra los atajos de Windows. Una segunda opción sería un servidor Node.js con un componente nativo para los atajos.

Con el SDK .NET 8 e Inno Setup 6, compila el instalador desde la raíz del proyecto.

```powershell
powershell -ExecutionPolicy Bypass -File ./source-code/build-installer.ps1
```

Crea el repositorio de GitHub, sube el código y publica etiquetas como **v0.1.0** y **v0.1.1**. El flujo de Actions empaqueta Windows x64 con el runtime incluido, escribe el repositorio de origen en **github-repo.txt** y publica el instalador y el ZIP en cada GitHub Release. Las versiones anteriores se descargan desde **Releases**. Para abrir una copia antigua sin redirigir a la instalación activa, ejecútala con **--ignore-installed**.

La actualización descarga el ZIP de la versión publicada, verifica el SHA-256 de GitHub, instala en una carpeta nueva y vuelve a abrir el panel.

[Historial de cambios](CHANGELOG.md)
