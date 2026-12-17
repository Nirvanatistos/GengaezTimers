# Gengaez Timers

CronÃ³metros de carrera para Gengaez Productions. La aplicaciÃ³n mantiene el tiempo en Windows y lo comparte con el panel de control y las fuentes de la transmisiÃ³n.

![Panel de control con seis participantes](source-code/docs/panel.png)

## Instalar, abrir y desinstalar

1. Ejecuta **dist/GengaezTimers-Setup.exe** y sigue el asistente en espaÃ±ol. Es una instalaciÃ³n por usuario sin permisos de administrador.
2. Busca **Gengaez Timers** en Inicio. Se abrirÃ¡ el panel en el navegador. MantÃ©n abierta la consola durante el evento. Pulsa **Ctrl+C** en esa ventana para cerrar el servidor.
3. Para desinstalar, elige **Desinstalar Gengaez Timers** en Inicio o en **ConfiguraciÃ³n de Windows â†’ Aplicaciones instaladas**. La desinstalación cierra el programa y elimina los archivos de instalación y actualización. Puedes elegir si quieres conservar o borrar tus ajustes, sonidos y logo.

Para controlar desde otro dispositivo, cierra el servidor y abre **Gengaez Timers - Red local** desde Inicio. Conecta ambos dispositivos a la misma red y copia el enlace de control desde **TransmisiÃ³n**. Si Windows pregunta, habilita el acceso en redes privadas. Trata ese enlace como una contraseÃ±a. Se genera uno nuevo al reiniciar el servidor.

## Preparar una carrera

1. En **ConfiguraciÃ³n**, elige la cantidad de participantes y uno de los diez temas. AÃ±ade personas con **AÃ±adir** y retÃ­ralas con la **Ã—** de su tarjeta. El panel pide confirmaciÃ³n.
2. Haz doble clic en el nombre para editarlo. ArrÃ¡stralo hacia la izquierda, el centro o la derecha de su fila para alinearlo. TambiÃ©n puedes cambiar la alineaciÃ³n y el sentido del cronÃ³metro en **Ajustes**. El inicio regresivo se escribe en segundos, por ejemplo 90 para un minuto y medio. El cronÃ³metro sigue bajo cero.
3. Define el aspecto general y las excepciones en cada tarjeta. Arrastra la barra de tamaÃ±o. Por defecto se usa un verde pastel y la marca final queda en amarillo. El formato inicial muestra horas, minutos y segundos enteros. Puedes elegir dos decimales para centÃ©simas o tres para milÃ©simas y usar cualquiera de las diez tipografÃ­as.
4. Configura atajos como **Ctrl+Shift+F8**. Los atajos globales de Windows funcionan con otra aplicaciÃ³n al frente. El panel indica cuando Windows no puede registrar una combinaciÃ³n. Las teclas se asignan al PC que ejecuta el programa.
5. Pulsa **Iniciar todos**. Puedes pausar un participante y reanudarlo sin afectar al resto. **Detener** congela la marca y pide confirmaciÃ³n. Al confirmar se asigna el siguiente puesto. Si dejas el cronÃ³metro detenido, podrÃ¡s reanudarlo o reiniciarlo. **Reiniciar todos** limpia la clasificaciÃ³n.

Las tarjetas ajustan su tamaÃ±o al espacio disponible. Si ya no caben con controles legibles, usa las flechas junto a **Participantes**. Los controles generales siguen actuando sobre todos los participantes, incluidos los de otras pÃ¡ginas.

## Transmitir

- En OBS, crea una fuente **Navegador** por participante y pega **Copiar URL OBS**. Ajusta el tamaÃ±o de la fuente y colÃ³cala donde quieras. Prueba 800 Ã— 220 como punto de partida.
- Crea una fuente Navegador adicional con el enlace de **Anuncios** para mostrar puestos en orden de confirmaciÃ³n. Puedes empezar con 1280 Ã— 720. MantÃ©n activa esta fuente durante la carrera y evita que se recargue al cambiar de escena. Los anuncios se reproducen uno por uno y aparecen solo en esa fuente.
- En **TransmisiÃ³n**, sube un MP3, WAV u otro formato compatible con el navegador para el inicio o para un nÃºmero de puesto. La fuente de anuncios reproduce ese sonido hasta 4,5 segundos. Si OBS controla el audio de la fuente, revisa su canal en el mezclador.
- En TikTok LIVE Studio, donde la instalaciÃ³n disponga de una fuente de enlace web, usa esos mismos enlaces. Si OBS se ejecuta en otro equipo, abre la modalidad de red local y sustituye 127.0.0.1 por la direcciÃ³n del PC que lleva el cronometraje.
- **Anclar** mantiene arriba la ventana del navegador que contiene el panel. Pulsa **Desanclar** para devolverla a su orden normal.

## DiseÃ±ar el anuncio de llegada

Abre **TransmisiÃ³n â†’ DiseÃ±ar anuncio**. Elige Campeonato, NeÃ³n o Editorial y cambia la tipografÃ­a. Arrastra el puesto, el nombre o el tiempo en la vista previa. Los campos X e Y permiten ajustar la posiciÃ³n con precisiÃ³n. Pulsa **Reproducir** para ver la entrada animada y **Guardar** para usar el diseÃ±o en la fuente de anuncios. El lienzo mantiene la proporciÃ³n 16:9 de 1280 Ã— 720 y las llegadas siguen saliendo en orden de confirmaciÃ³n.

![Editor de anuncios](source-code/docs/editor-anuncio.png)

![Anuncio de llegada en la fuente de OBS](source-code/docs/anuncio-obs.png)

## Personalizar el logo y el arranque

Guarda tu imagen con el nombre **logo.png** en **%LOCALAPPDATA%\GengaezTimers**. Puedes pegar esa ruta en la barra del Explorador despuÃ©s de abrir Gengaez Timers al menos una vez. Recarga el panel para ver el logo a la izquierda del tÃ­tulo. La imagen conserva su proporciÃ³n y admite transparencia. Esta carpeta se conserva al reinstalar o actualizar.

Reemplaza **wwwroot/assets/splash.png** por tu PNG, con transparencia si quieres. Se muestra al abrir el panel por primera vez en una pestaÃ±a. Los ajustes y sonidos se guardan en **%LOCALAPPDATA%\GengaezTimers**. Cada inicio del programa prepara una carrera nueva.

## CÃ³digo y publicaciÃ³n

La opciÃ³n elegida es **C#/.NET con panel HTML, CSS y JavaScript**. Un HTML suelto serÃ­a prÃ¡ctico para una demo compartida en una pestaÃ±a. Un servidor local permite compartir el reloj con OBS y el telÃ©fono, y el ejecutable registra los atajos de Windows. Una segunda opciÃ³n serÃ­a un servidor Node.js con un componente nativo para los atajos.

Con el SDK .NET 8 e Inno Setup 6, compila el instalador desde la raÃ­z del proyecto.

```powershell
powershell -ExecutionPolicy Bypass -File ./source-code/build-installer.ps1
```

Crea el repositorio de GitHub, sube el cÃ³digo y publica etiquetas como **v0.1.0** y **v0.1.1**. El flujo de Actions empaqueta Windows x64 con el runtime incluido, escribe el repositorio de origen en **github-repo.txt** y publica el instalador y el ZIP en cada GitHub Release. Las versiones anteriores se descargan desde **Releases**. Para abrir una copia antigua sin redirigir a la instalaciÃ³n activa, ejecÃºtala con **--ignore-installed**.

Al abrir el panel desde el PC, se consulta si hay una versiÃ³n mayor. Cuando aparece **Actualizar**, reinicia la carrera y confirma. La aplicaciÃ³n descarga y verifica el SHA-256 publicado por GitHub, instala en una carpeta nueva y vuelve a abrir el panel. Para probar este flujo completo se necesitan dos Releases en el repositorio real.

[Historial de cambios](CHANGELOG.md)
