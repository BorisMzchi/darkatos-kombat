#!/usr/bin/env python3
"""Abre o jogo no navegador (Windows, Mac ou Linux). Feche com Ctrl+C."""
import functools, http.server, os, threading, time, webbrowser

PORTA = int(os.environ.get('PORTA', 8124))


class Jogo(http.server.SimpleHTTPRequestHandler):
    # no Windows o registro pode dizer que .js é texto comum, e aí o navegador recusa os módulos
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.json': 'application/json'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')  # depois de um git pull, basta recarregar a página
        super().end_headers()


if __name__ == '__main__':
    pasta = os.path.dirname(os.path.abspath(__file__))
    with http.server.ThreadingHTTPServer(('127.0.0.1', PORTA), functools.partial(Jogo, directory=pasta)) as s:
        url = f'http://localhost:{PORTA}'
        print('Jogo aberto em', url, '(Ctrl+C fecha)')
        if not os.environ.get('SEM_NAVEGADOR'):
            # endereço novo a cada vez: a página nunca vem do que o navegador guardou
            threading.Timer(0.5, webbrowser.open, [f'{url}/?v={int(time.time())}']).start()
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            pass
