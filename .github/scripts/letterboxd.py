#!/usr/bin/env python3
"""Holt die zuletzt gesehenen Filme aus dem Letterboxd-Feed und schreibt sie in index.html.

Läuft täglich über .github/workflows/letterboxd.yml, lokal mit:
    python3 .github/scripts/letterboxd.py
Nur Standardbibliothek. Poster landen in images/gesehen/, damit Besucher keine
fremden Server abrufen. Mit TMDB_TOKEN (Lesezugriffstoken, freiwillig) kommen neue
Filme mit deutschem Titel und deutschem Poster, sonst mit den Angaben von Letterboxd.
Ist der Feed nicht erreichbar oder leer, bricht das Skript ab und index.html bleibt, wie sie ist.
"""
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from html import escape
from pathlib import Path

WURZEL = Path(__file__).resolve().parents[2]
SEITE = WURZEL / "index.html"
BILDER = WURZEL / "images" / "gesehen"
MERKER = WURZEL / ".github" / "letterboxd.json"  # Titel und Posterquelle je Film
FEED = "https://letterboxd.com/xerxesiv/rss/"
ANZAHL = 10
ANFANG, ENDE = "<!-- letterboxd:anfang -->", "<!-- letterboxd:ende -->"
NS = {"lb": "https://letterboxd.com", "tmdb": "https://themoviedb.org"}
ERLAUBT = ("letterboxd.com", "a.ltrbxd.com", "api.themoviedb.org", "image.tmdb.org")


def erlaubt(url):
    teile = urllib.parse.urlsplit(url)
    return teile.scheme == "https" and teile.hostname in ERLAUBT


def hole(url, token=None):
    if not erlaubt(url):
        raise ValueError(f"Unerwartete Adresse: {url}")
    kopf = {"User-Agent": "Mozilla/5.0 (compatible; rss-reader)"}
    if token:
        kopf["Authorization"] = f"Bearer {token}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=kopf), timeout=30) as antwort:
        return antwort.read(5_000_000)


def filme_aus_feed(xml):
    filme = []
    for eintrag in ET.fromstring(xml).iter("item"):
        titel = eintrag.findtext("lb:filmTitle", namespaces=NS)
        link = eintrag.findtext("link") or ""
        if not titel or not link.startswith("https://letterboxd.com/"):
            continue  # Listen stehen im selben Feed
        film_id = eintrag.findtext("tmdb:movieId", namespaces=NS) or ""
        slug = re.search(r"/film/([a-z0-9-]+)", link)
        if not slug:
            continue
        poster = re.search(r'<img src="([^"]+)"', eintrag.findtext("description") or "")
        wertung = eintrag.findtext("lb:memberRating", namespaces=NS)
        filme.append({
            "schluessel": film_id if film_id.isdigit() else slug.group(1),
            "tmdb": film_id if film_id.isdigit() else None,
            "titel": titel,
            "link": link,
            "sterne": float(wertung) if wertung else None,
            "poster": poster.group(1) if poster else None,
        })
        if len(filme) == ANZAHL:
            break
    return filme


def angaben(film, token):
    """Titel und Posteradresse, auf Deutsch, sofern TMDB erreichbar ist."""
    titel, poster = film["titel"], film["poster"]
    if token and film["tmdb"]:
        try:
            daten = json.loads(hole(f"https://api.themoviedb.org/3/movie/{film['tmdb']}?language=de-DE", token))
            titel = daten.get("title") or titel
            if daten.get("poster_path"):
                poster = "https://image.tmdb.org/t/p/w342" + daten["poster_path"]
        except Exception as fehler:  # dann eben die Angaben von Letterboxd
            print(f"TMDB ohne Ergebnis für {titel}: {fehler}", file=sys.stderr)
    return {"titel": re.sub(r"[“”]", "", titel).strip(), "poster": poster}


def sterne(wert):
    if not wert:
        return ""
    zeichen = "★" * int(wert) + ("½" if wert % 1 else "")
    return (f'<br><span class="sterne" role="img" aria-label="{wert:g} von 5 Sternen">'.replace(".", ",")
            + zeichen + "</span>")


def main():
    text = SEITE.read_text(encoding="utf-8")
    if text.count(ANFANG) != 1 or text.count(ENDE) != 1:
        sys.exit("Markierungen in index.html fehlen oder sind doppelt.")
    filme = filme_aus_feed(hole(FEED))
    if not filme:
        sys.exit("Keine Filme im Feed gefunden.")

    token = os.environ.get("TMDB_TOKEN", "").strip()
    merker = json.loads(MERKER.read_text(encoding="utf-8")) if MERKER.exists() else {}
    BILDER.mkdir(parents=True, exist_ok=True)
    neu, zeilen = {}, []
    for film in filme:
        name = film["schluessel"]
        info = merker.get(name) or angaben(film, token)
        bild = BILDER / f"{name}.jpg"
        if not bild.exists() and info["poster"]:
            try:  # fehlt ein Poster, steht dort eine leere Fläche; der nächste Lauf versucht es erneut
                daten = hole(info["poster"])
                if not daten.startswith(b"\xff\xd8"):
                    raise ValueError("kein JPEG")
                bild.write_bytes(daten)
            except Exception as fehler:
                print(f"Kein Poster für {info['titel']}: {fehler}", file=sys.stderr)
        neu[name] = info
        titel = escape(info["titel"])
        poster = (f'<img loading="lazy" decoding="async" src="images/gesehen/{name}.jpg" width="128" height="192" alt="">'
                  if bild.exists() else '<span class="ohne-poster"></span>')
        zeilen.append(f'    <li><a href="{escape(film["link"])}" target="_blank">{poster}'
                      f"<span>{titel}{sterne(film['sterne'])}</span></a></li>")

    vorn, rest = text.split(ANFANG)
    hinten = rest.split(ENDE)[1]
    SEITE.write_text(vorn + ANFANG + "\n" + "\n".join(zeilen) + "\n    " + ENDE + hinten, encoding="utf-8")
    MERKER.write_text(json.dumps(neu, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for bild in BILDER.glob("*.jpg"):
        if bild.stem not in neu:
            bild.unlink()
    print(f"{len(zeilen)} Filme eingetragen.")


if __name__ == "__main__":
    main()
