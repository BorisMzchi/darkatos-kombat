#!/bin/bash
# Sons do menu (mover, confirmar e voltar): tambor grave, lâmina e gongo, feitos com as gravações CC0 que já estão em sons/.
# uso: ferramentas/sons_menu.sh [pasta de saída; sem ela, grava em sons/]
cd "$(dirname "$0")/../sons" || exit 1; OUT=${1:-.}; T=aresample=44100
mk() { ffmpeg -v error -y "${@:3}" -ar 44100 -ac 1 -f wav - | ffmpeg -v error -y -i - -af "volume=$2" -c:a libvorbis -q:a 5 "$OUT/$1_1.ogg"; }
mk menu 0.355 -i forte_1.ogg -i lamina_1.ogg -filter_complex "[0]asetrate=27342,$T,lowpass=900,volume=1.2[a];[1]asetrate=35280,$T,highpass=700,volume=0.22,atrim=0:0.12[b];[a][b]amix=2:normalize=0,atrim=0:0.2,afade=t=out:st=0.08:d=0.12"
mk escolhe 0.794 -i gongo_1.ogg -i forte_2.ogg -i contra_1.ogg -filter_complex "[0]asetrate=31752,$T,volume=0.9[a];[1]asetrate=24255,$T,lowpass=1400,volume=1.5[b];[2]asetrate=30870,$T,volume=0.3[c];[a][b][c]amix=3:normalize=0,atrim=0:1.5,afade=t=out:st=0.5:d=1"
mk volta 0.501 -i forte_3.ogg -i saca_2.ogg -filter_complex "[0]asetrate=22050,$T,lowpass=700,volume=1.2[a];[1]areverse,asetrate=33075,$T,volume=0.2,atrim=0:0.35[b];[a][b]amix=2:normalize=0,atrim=0:0.45,afade=t=out:st=0.2:d=0.25"
