---
name: Полар Метал
description: Визуальная система тестового лендинга по Ref/Home.png.
colors:
  primary: '#0c5184'
  ink: '#081923'
  muted: '#4c626a'
  line: '#cbd9dc'
  pale: '#f3f8f8'
  paper: '#ffffff'
typography:
  display:
    fontFamily: 'Unbounded Variable, sans-serif'
    fontWeight: 630
    lineHeight: 1.06
    letterSpacing: '-0.04em'
  body:
    fontFamily: 'Manrope Variable, sans-serif'
    fontWeight: 450
    lineHeight: 1.5
rounded:
  square: '0px'
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.paper}'
    rounded: '{rounded.square}'
---

## Overview
Карточки читаются как разделы каталога: сначала торец изделия и материал, затем названия подразделов и примеры продукции. Фотографии не содержат интерфейсного текста.

## Colors
Синий выделяет действие и вторую строку заголовка. Светлые серо-голубые поля отделяют преимущества и форму от белого каталога. Тёмный фон завершает страницу.

## Typography
Unbounded используется для заголовков, Manrope — для описаний и элементов управления. Шрифты поставляются локально с кириллицей.

## Layout
Максимальная ширина контента — 1216 px; панель каталога — 1296 px. Панель перекрывает нижнюю часть баннера. До 700 px категории и форма выстраиваются в одну колонку, меню раскрывается кнопкой.

## Components
Прямоугольная синяя кнопка — основное действие; контурная — второстепенное. Иконки со штрихом дополняют подписи. Фокус выделен контрастным контуром. Светлая строка файла и сообщение о результате остаются внутри формы.
