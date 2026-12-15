@echo off
setlocal
title Market Ludo price relay setup (sabha)
echo.
echo  Sets up the Market Ludo price relay on your server "sabha" in one go.
echo  It asks for the CoinGecko key, then your server's sudo password if it has one.
echo  Safe to run again.
echo.
where ssh >nul 2>&1 || (echo ssh was not found. Turn on OpenSSH Client in Settings, Apps, Optional features. & pause & exit /b 1)
set "CGKEY="
set /p "CGKEY=Paste the CoinGecko API key, starting with CG-, and press Enter: "
if not defined CGKEY (echo No key entered. Nothing was changed. & pause & exit /b 1)
echo.
echo Sending the key to the server. It never goes into a command line there...
(echo %CGKEY%)| ssh sabha "umask 077; cat > ~/.vegam-cg-key"
if errorlevel 1 (set "CGKEY=" & echo Could not reach sabha over ssh. Nothing was changed. & pause & exit /b 1)
set "CGKEY="
echo.
echo Running the setup on the server...
ssh -t sabha "curl -fsSL https://raw.githubusercontent.com/ch4itu/Smaran/main/vegam/relay/setup-server.sh -o /tmp/vegam-setup.sh && bash /tmp/vegam-setup.sh"
if errorlevel 1 (echo. & echo The setup stopped. Copy the lines above and send them to Claude.) else (echo. & echo All done. Market Ludo now gets live prices every second.)
echo.
pause
