"""
SATP-BA: Sistema de Alerta Temprana Pluviométrica - Provincia de Buenos Aires
Módulo de Procesamiento, Integración Open-Meteo y Lógica de Comunicación de Riesgo.
Catálogo Oficial Completo de los 135 Municipios de la Provincia de Buenos Aires.
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import numpy as np
import pandas as pd
import requests

# -----------------------------------------------------------------------------
# 1. CATÁLOGO OFICIAL COMPLETO DE LOS 135 MUNICIPIOS DE LA PROVINCIA DE BUENOS AIRES
# -----------------------------------------------------------------------------
MUNICIPIOS_PBA: Dict[str, Dict[str, Any]] = {
    # --- AMBA y Gran Buenos Aires ---
    "Almirante Brown": {"lat": -34.8000, "lon": -58.3900, "zona": "AMBA Sur", "cuenca": "Arroyos San Francisco y Las Piedras / Matanza", "cabecera": "Adrogué"},
    "Avellaneda": {"lat": -34.6600, "lon": -58.3600, "zona": "AMBA Sur", "cuenca": "Cuenca Matanza-Riachuelo / Río de la Plata", "cabecera": "Avellaneda"},
    "Berazategui": {"lat": -34.7600, "lon": -58.2100, "zona": "AMBA Sur", "cuenca": "Arroyos Las Conchitas y Plátanos", "cabecera": "Berazategui"},
    "Berisso": {"lat": -34.8700, "lon": -57.8800, "zona": "AMBA / Capital", "cuenca": "Canales Aliviadores Litoral Río de la Plata", "cabecera": "Berisso"},
    "Cañuelas": {"lat": -35.0500, "lon": -58.7500, "zona": "AMBA Oeste", "cuenca": "Cuenca Alta Matanza-Riachuelo", "cabecera": "Cañuelas"},
    "Ensenada": {"lat": -34.8600, "lon": -57.9100, "zona": "AMBA / Capital", "cuenca": "Arroyo Rodríguez / Litoral Río de la Plata", "cabecera": "Ensenada"},
    "Escobar": {"lat": -34.3500, "lon": -58.8000, "zona": "AMBA Norte", "cuenca": "Baja Cuenca Río Luján y Delta", "cabecera": "Belén de Escobar"},
    "Esteban Echeverría": {"lat": -34.8200, "lon": -58.4700, "zona": "AMBA Sur", "cuenca": "Cuenca Media Matanza-Riachuelo", "cabecera": "Monte Grande"},
    "Ezeiza": {"lat": -34.8500, "lon": -58.5200, "zona": "AMBA Sur", "cuenca": "Cuenca Río Matanza y Arroyo Aguirre", "cabecera": "José María Ezeiza"},
    "Florencio Varela": {"lat": -34.8000, "lon": -58.2800, "zona": "AMBA Sur", "cuenca": "Arroyo Las Piedras / Santo Domingo", "cabecera": "Florencio Varela"},
    "General Rodríguez": {"lat": -34.6100, "lon": -58.9500, "zona": "AMBA Oeste", "cuenca": "Cuenca Alta Río Reconquista", "cabecera": "General Rodríguez"},
    "General San Martín": {"lat": -34.5800, "lon": -58.5300, "zona": "AMBA Norte", "cuenca": "Cuenca Río Reconquista / Zanjón José Ingenieros", "cabecera": "San Martín"},
    "Hurlingham": {"lat": -34.5900, "lon": -58.6400, "zona": "AMBA Oeste", "cuenca": "Arroyo Morón / Río Reconquista", "cabecera": "Hurlingham"},
    "Ituzaingó": {"lat": -34.6600, "lon": -58.6700, "zona": "AMBA Oeste", "cuenca": "Cuenca Río Reconquista", "cabecera": "Ituzaingó"},
    "José C. Paz": {"lat": -34.5100, "lon": -58.7700, "zona": "AMBA Norte", "cuenca": "Cuenca Alta Arroyo Pinazo / Luján", "cabecera": "José C. Paz"},
    "La Matanza": {"lat": -34.6783, "lon": -58.5639, "zona": "AMBA Oeste", "cuenca": "Cuenca Matanza-Riachuelo", "cabecera": "San Justo"},
    "La Plata": {"lat": -34.9214, "lon": -57.9545, "zona": "AMBA / Capital", "cuenca": "Arroyos El Gato, Maldonado y Carnaval", "cabecera": "La Plata"},
    "Lanús": {"lat": -34.7000, "lon": -58.3900, "zona": "AMBA Sur", "cuenca": "Cuenca Baja Matanza-Riachuelo", "cabecera": "Lanús"},
    "Lomas de Zamora": {"lat": -34.7600, "lon": -58.4000, "zona": "AMBA Sur", "cuenca": "Arroyos del Rey y Unamuno / Matanza", "cabecera": "Lomas de Zamora"},
    "Malvinas Argentinas": {"lat": -34.5200, "lon": -58.7000, "zona": "AMBA Norte", "cuenca": "Arroyos Basualdo y Cuzco / Reconquista", "cabecera": "Los Polvorines"},
    "Marcos Paz": {"lat": -34.7800, "lon": -58.8300, "zona": "AMBA Oeste", "cuenca": "Arroyo Morales / Cuenca Matanza", "cabecera": "Marcos Paz"},
    "Merlo": {"lat": -34.6700, "lon": -58.7300, "zona": "AMBA Oeste", "cuenca": "Río Reconquista y Arroyos Torres y Salguero", "cabecera": "Merlo"},
    "Moreno": {"lat": -34.6500, "lon": -58.7900, "zona": "AMBA Oeste", "cuenca": "Dique Roggero / Cuenca Río Reconquista", "cabecera": "Moreno"},
    "Morón": {"lat": -34.6534, "lon": -58.6198, "zona": "AMBA Oeste", "cuenca": "Cuenca Arroyo Morón / Río Reconquista", "cabecera": "Morón"},
    "Pilar": {"lat": -34.4600, "lon": -58.9100, "zona": "AMBA Norte", "cuenca": "Cuenca Media Río Luján", "cabecera": "Pilar"},
    "Presidente Perón": {"lat": -34.9200, "lon": -58.3900, "zona": "AMBA Sur", "cuenca": "Arroyo Cajaravilla / Cuenca Matanza", "cabecera": "Guernica"},
    "Quilmes": {"lat": -34.7242, "lon": -58.2525, "zona": "AMBA Sur", "cuenca": "Arroyos San Francisco y Las Piedras", "cabecera": "Quilmes"},
    "San Fernando": {"lat": -34.4400, "lon": -58.5600, "zona": "AMBA Norte", "cuenca": "Río Luján / Delta del Paraná", "cabecera": "San Fernando"},
    "San Isidro": {"lat": -34.4716, "lon": -58.5284, "zona": "AMBA Norte", "cuenca": "Río Reconquista / Litoral Río de la Plata", "cabecera": "San Isidro"},
    "San Miguel": {"lat": -34.5400, "lon": -58.7100, "zona": "AMBA Norte", "cuenca": "Cuenca Río Reconquista y Arroyo Los Berros", "cabecera": "San Miguel"},
    "San Vicente": {"lat": -35.0200, "lon": -58.4200, "zona": "AMBA Sur", "cuenca": "Laguna de San Vicente / Cuenca Samborombón", "cabecera": "San Vicente"},
    "Tigre": {"lat": -34.4200, "lon": -58.5800, "zona": "AMBA Norte", "cuenca": "Delta del Paraná / Río Reconquista y Luján", "cabecera": "Tigre"},
    "Tres de Febrero": {"lat": -34.6000, "lon": -58.5600, "zona": "AMBA Norte", "cuenca": "Cuenca Río Reconquista", "cabecera": "Caseros"},
    "Vicente López": {"lat": -34.5300, "lon": -58.4800, "zona": "AMBA Norte", "cuenca": "Arroyos Medrano y White / Río de la Plata", "cabecera": "Olivos"},

    # --- Zona Norte y Delta ---
    "Arrecifes": {"lat": -34.0600, "lon": -60.1000, "zona": "Zona Norte", "cuenca": "Río Arrecifes", "cabecera": "Arrecifes"},
    "Baradero": {"lat": -33.8100, "lon": -59.5000, "zona": "Zona Norte", "cuenca": "Río Baradero / Río Paraná", "cabecera": "Baradero"},
    "Campana": {"lat": -34.1687, "lon": -58.9591, "zona": "Zona Norte", "cuenca": "Río Paraná de las Palmas / Delta", "cabecera": "Campana"},
    "Capitán Sarmiento": {"lat": -34.1700, "lon": -59.7900, "zona": "Zona Norte", "cuenca": "Arroyo Cañada Marta / Arrecifes", "cabecera": "Capitán Sarmiento"},
    "Carmen de Areco": {"lat": -34.3800, "lon": -59.8200, "zona": "Zona Norte", "cuenca": "Cuenca Alta Río Areco", "cabecera": "Carmen de Areco"},
    "Colón": {"lat": -33.9000, "lon": -61.1000, "zona": "Zona Norte", "cuenca": "Arroyo El Salto / Río Arrecifes", "cabecera": "Colón"},
    "Exaltación de la Cruz": {"lat": -34.2900, "lon": -59.1000, "zona": "Zona Norte", "cuenca": "Arroyo de la Cruz / Río Paraná", "cabecera": "Capilla del Señor"},
    "Pergamino": {"lat": -33.8899, "lon": -60.5736, "zona": "Zona Norte", "cuenca": "Arroyo Pergamino / Cuenca Río Arrecifes", "cabecera": "Pergamino"},
    "Ramallo": {"lat": -33.4800, "lon": -60.0000, "zona": "Zona Norte", "cuenca": "Arroyo Las Hermanas / Río Paraná", "cabecera": "Ramallo"},
    "Rojas": {"lat": -34.1900, "lon": -60.7300, "zona": "Zona Norte", "cuenca": "Río Rojas / Río Arrecifes", "cabecera": "Rojas"},
    "Salto": {"lat": -34.2900, "lon": -60.2500, "zona": "Zona Norte", "cuenca": "Río Salto / Río Arrecifes", "cabecera": "Salto"},
    "San Antonio de Areco": {"lat": -34.2400, "lon": -59.4700, "zona": "Zona Norte", "cuenca": "Cuenca Media Río Areco", "cabecera": "San Antonio de Areco"},
    "San Nicolás de los Arroyos": {"lat": -33.3335, "lon": -60.2110, "zona": "Zona Norte", "cuenca": "Arroyo del Medio / Río Paraná", "cabecera": "San Nicolás"},
    "San Pedro": {"lat": -33.6800, "lon": -59.6700, "zona": "Zona Norte", "cuenca": "Río Paraná / Riacho San Pedro", "cabecera": "San Pedro"},
    "Zárate": {"lat": -34.0958, "lon": -59.0287, "zona": "Zona Norte", "cuenca": "Río Paraná de las Palmas / Delta", "cabecera": "Zárate"},

    # --- Cuenca del Salado y Noroeste ---
    "Alberti": {"lat": -35.0300, "lon": -60.2800, "zona": "Cuenca del Salado", "cuenca": "Tramo Superior Río Salado", "cabecera": "Alberti"},
    "Bragado": {"lat": -35.1200, "lon": -60.4900, "zona": "Cuenca del Salado", "cuenca": "Lagunas de Bragado / Río Salado", "cabecera": "Bragado"},
    "Brandsen": {"lat": -35.1700, "lon": -58.2300, "zona": "Cuenca del Salado", "cuenca": "Río Samborombón", "cabecera": "Coronel Brandsen"},
    "Carlos Casares": {"lat": -35.6200, "lon": -61.3700, "zona": "Cuenca del Salado", "cuenca": "Cuenca Endorreica del Noroeste / Canal Mercante", "cabecera": "Carlos Casares"},
    "Carlos Tejedor": {"lat": -35.3900, "lon": -62.4200, "zona": "Cuenca del Salado", "cuenca": "Bañados y Cañadas del Noroeste", "cabecera": "Carlos Tejedor"},
    "Chacabuco": {"lat": -34.6400, "lon": -60.4700, "zona": "Cuenca del Salado", "cuenca": "Río Salado / Cañada Las Horquetas", "cabecera": "Chacabuco"},
    "Chascomús": {"lat": -35.5786, "lon": -58.0105, "zona": "Cuenca del Salado", "cuenca": "Sistema Lagunas Encadenadas de Chascomús", "cabecera": "Chascomús"},
    "Chivilcoy": {"lat": -34.8900, "lon": -60.0200, "zona": "Cuenca del Salado", "cuenca": "Río Salado / Cañada de Chivilcoy", "cabecera": "Chivilcoy"},
    "Dolores": {"lat": -36.3132, "lon": -57.6792, "zona": "Cuenca del Salado", "cuenca": "Canales Aliviadores Río Salado (Canal A y 9)", "cabecera": "Dolores"},
    "Florentino Ameghino": {"lat": -34.8400, "lon": -62.4700, "zona": "Cuenca del Salado", "cuenca": "Lagunas del Límite con La Pampa", "cabecera": "Ameghino"},
    "General Alvear": {"lat": -36.0000, "lon": -59.9800, "zona": "Cuenca del Salado", "cuenca": "Arroyo Las Flores / Río Salado", "cabecera": "General Alvear"},
    "General Arenales": {"lat": -34.3000, "lon": -61.3000, "zona": "Cuenca del Salado", "cuenca": "Cuenca Alta Río Salado", "cabecera": "General Arenales"},
    "General Belgrano": {"lat": -35.7667, "lon": -58.4833, "zona": "Cuenca del Salado", "cuenca": "Tramo Medio Río Salado", "cabecera": "General Belgrano"},
    "General Guido": {"lat": -36.6300, "lon": -57.8000, "zona": "Cuenca del Salado", "cuenca": "Canal 2 / Cuenca Deprimida del Salado", "cabecera": "General Guido"},
    "General Las Heras": {"lat": -34.9300, "lon": -58.9400, "zona": "Cuenca del Salado", "cuenca": "Cuenca Alta Río Matanza y Río Salado", "cabecera": "General Las Heras"},
    "General Lavalle": {"lat": -36.4100, "lon": -56.9400, "zona": "Cuenca del Salado", "cuenca": "Ría de Ajó / Bahía de Samborombón", "cabecera": "General Lavalle"},
    "General Paz": {"lat": -35.5100, "lon": -58.3200, "zona": "Cuenca del Salado", "cuenca": "Laguna de Ranchos / Río Samborombón", "cabecera": "Ranchos"},
    "General Pinto": {"lat": -34.7600, "lon": -61.8900, "zona": "Cuenca del Salado", "cuenca": "Lagunas Encadenadas del Noroeste", "cabecera": "General Pinto"},
    "General Viamonte": {"lat": -35.0000, "lon": -61.0300, "zona": "Cuenca del Salado", "cuenca": "Arroyo Huetel / Río Salado", "cabecera": "Los Toldos"},
    "General Villegas": {"lat": -35.0300, "lon": -63.0100, "zona": "Cuenca del Salado", "cuenca": "Sistema de Lagunas del Noroeste Bonaerense", "cabecera": "General Villegas"},
    "Hipólito Yrigoyen": {"lat": -35.9800, "lon": -61.7100, "zona": "Cuenca del Salado", "cuenca": "Canal Arturo Jauretche / Bañados", "cabecera": "Henderson"},
    "Junín": {"lat": -34.5800, "lon": -60.9500, "zona": "Cuenca del Salado", "cuenca": "Laguna de Gómez / Río Salado Superior", "cabecera": "Junín"},
    "Las Flores": {"lat": -36.0150, "lon": -59.0989, "zona": "Cuenca del Salado", "cuenca": "Arroyo Las Flores / Río Salado", "cabecera": "Las Flores"},
    "Leandro N. Alem": {"lat": -34.5000, "lon": -61.5400, "zona": "Cuenca del Salado", "cuenca": "Laguna Mar Chiquita de Junín", "cabecera": "Vedia"},
    "Lezama": {"lat": -35.8900, "lon": -57.8800, "zona": "Cuenca del Salado", "cuenca": "Río Salado Inferior y Canales Aliviadores", "cabecera": "Lezama"},
    "Lincoln": {"lat": -34.8700, "lon": -61.5300, "zona": "Cuenca del Salado", "cuenca": "Lagunas del Noroeste / Canal Arturo Jauretche", "cabecera": "Lincoln"},
    "Lobos": {"lat": -35.1900, "lon": -59.1000, "zona": "Cuenca del Salado", "cuenca": "Laguna de Lobos / Arroyo Salgado", "cabecera": "Lobos"},
    "Luján": {"lat": -34.5700, "lon": -59.1100, "zona": "Cuenca del Salado", "cuenca": "Cuenca Media y Baja Río Luján", "cabecera": "Luján"},
    "Magdalena": {"lat": -35.0800, "lon": -57.5100, "zona": "Cuenca del Salado", "cuenca": "Río Samborombón / Litoral Río de la Plata", "cabecera": "Magdalena"},
    "Mercedes": {"lat": -34.6500, "lon": -59.4300, "zona": "Cuenca del Salado", "cuenca": "Río Luján Superior y Arroyo Balta", "cabecera": "Mercedes"},
    "San Miguel del Monte": {"lat": -35.4389, "lon": -58.8083, "zona": "Cuenca del Salado", "cuenca": "Laguna de Monte / Río Salado", "cabecera": "Monte"},
    "Navarro": {"lat": -35.0000, "lon": -59.2800, "zona": "Cuenca del Salado", "cuenca": "Laguna de Navarro / Cuenca Salado", "cabecera": "Navarro"},
    "Nueve de Julio": {"lat": -35.4500, "lon": -60.8800, "zona": "Cuenca del Salado", "cuenca": "Canal Mercante / Cuenca Salado", "cabecera": "9 de Julio"},
    "Pehuajó": {"lat": -35.8100, "lon": -61.9000, "zona": "Cuenca del Salado", "cuenca": "Canal Jauretche / Bañados de Pehuajó", "cabecera": "Pehuajó"},
    "Pellegrini": {"lat": -36.2700, "lon": -63.1600, "zona": "Cuenca del Salado", "cuenca": "Lagunas del Límite Oeste", "cabecera": "Pellegrini"},
    "Pila": {"lat": -36.0000, "lon": -58.1400, "zona": "Cuenca del Salado", "cuenca": "Bañados del Salado Inferior y Canal 9", "cabecera": "Pila"},
    "Punta Indio": {"lat": -35.3800, "lon": -57.3400, "zona": "Cuenca del Salado", "cuenca": "Bahía de Samborombón / Río Samborombón", "cabecera": "Verónica"},
    "Rivadavia": {"lat": -35.4900, "lon": -62.9700, "zona": "Cuenca del Salado", "cuenca": "Complejo Lacustre del Noroeste", "cabecera": "América"},
    "Roque Pérez": {"lat": -35.4000, "lon": -59.3300, "zona": "Cuenca del Salado", "cuenca": "Río Salado / Arroyo Saladillo", "cabecera": "Roque Pérez"},
    "Saladillo": {"lat": -35.6400, "lon": -59.7800, "zona": "Cuenca del Salado", "cuenca": "Arroyo Saladillo / Río Salado", "cabecera": "Saladillo"},
    "Salliqueló": {"lat": -36.7500, "lon": -62.9600, "zona": "Cuenca del Salado", "cuenca": "Cuenca Endorreica del Sudoeste", "cabecera": "Salliqueló"},
    "San Andrés de Giles": {"lat": -34.4400, "lon": -59.4500, "zona": "Cuenca del Salado", "cuenca": "Arroyo de Giles / Río Areco", "cabecera": "San Andrés de Giles"},
    "Suipacha": {"lat": -34.7700, "lon": -59.6900, "zona": "Cuenca del Salado", "cuenca": "Cuenca Alta Río Luján", "cabecera": "Suipacha"},
    "Tapalqué": {"lat": -36.3600, "lon": -60.0200, "zona": "Cuenca del Salado", "cuenca": "Arroyo Tapalqué / Río Salado", "cabecera": "Tapalqué"},
    "Tordillo": {"lat": -36.5300, "lon": -57.3200, "zona": "Cuenca del Salado", "cuenca": "Canal A / Bahía de Samborombón", "cabecera": "General Conesa"},
    "Trenque Lauquen": {"lat": -35.9800, "lon": -62.7300, "zona": "Cuenca del Salado", "cuenca": "Laguna Hinojo Grande y Red Endorreica", "cabecera": "Trenque Lauquen"},
    "Tres Lomas": {"lat": -36.4600, "lon": -62.8600, "zona": "Cuenca del Salado", "cuenca": "Lagunas del Oeste Bonaerense", "cabecera": "Tres Lomas"},
    "25 de Mayo": {"lat": -35.4300, "lon": -60.1700, "zona": "Cuenca del Salado", "cuenca": "Laguna Mulitas / Cuenca Río Salado", "cabecera": "25 de Mayo"},

    # --- Centro y Sistema Serrano ---
    "Ayacucho": {"lat": -37.1500, "lon": -58.4900, "zona": "Centro", "cuenca": "Arroyo Tandileofú / Cuenca del Salado", "cabecera": "Ayacucho"},
    "Azul": {"lat": -36.7770, "lon": -59.8583, "zona": "Centro", "cuenca": "Arroyo del Azul / Sistema Tandilia", "cabecera": "Azul"},
    "Balcarce": {"lat": -37.8500, "lon": -58.2600, "zona": "Centro", "cuenca": "Arroyos Pantanoso y Dulce / Sistema Tandilia", "cabecera": "Balcarce"},
    "Benito Juárez": {"lat": -37.6700, "lon": -59.8000, "zona": "Centro", "cuenca": "Arroyos Los Leones y Quequén Chico", "cabecera": "Benito Juárez"},
    "Bolívar": {"lat": -36.2307, "lon": -61.1158, "zona": "Centro", "cuenca": "Arroyo Vallimanca / Cuenca del Salado", "cabecera": "San Carlos de Bolívar"},
    "Castelli": {"lat": -36.0900, "lon": -57.8000, "zona": "Centro", "cuenca": "Laguna La Rosita / Tramo Final Río Salado", "cabecera": "Castelli"},
    "Daireaux": {"lat": -36.6000, "lon": -61.7500, "zona": "Centro", "cuenca": "Bañados y Lagunas Encadenadas del Oeste", "cabecera": "Daireaux"},
    "General La Madrid": {"lat": -37.2500, "lon": -61.2600, "zona": "Centro", "cuenca": "Arroyo Salado de Laprida / Ventania", "cabecera": "General La Madrid"},
    "Guaminí": {"lat": -37.0300, "lon": -62.4200, "zona": "Centro", "cuenca": "Laguna del Monte y Lagunas Encadenadas del Oeste", "cabecera": "Guaminí"},
    "Laprida": {"lat": -37.5400, "lon": -60.8000, "zona": "Centro", "cuenca": "Arroyos Salado y Quillalauquen", "cabecera": "Laprida"},
    "Olavarría": {"lat": -36.8927, "lon": -60.3225, "zona": "Centro", "cuenca": "Arroyo Tapalqué / Serranías Bayas", "cabecera": "Olavarría"},
    "Rauch": {"lat": -36.7700, "lon": -59.0900, "zona": "Centro", "cuenca": "Arroyo Chapaleofú / Salado", "cabecera": "Rauch"},
    "Tandil": {"lat": -37.3217, "lon": -59.1332, "zona": "Centro", "cuenca": "Cuenca Serrana Sistema Tandilia", "cabecera": "Tandil"},

    # --- Costa Atlántica ---
    "General Alvarado": {"lat": -38.2700, "lon": -57.8400, "zona": "Costa Atlántica", "cuenca": "Arroyo El Durazno / Vertiente Atlántica", "cabecera": "Miramar"},
    "General Juan Madariaga": {"lat": -37.0000, "lon": -57.1400, "zona": "Costa Atlántica", "cuenca": "Laguna Salada Grande / Canales Aliviadores", "cabecera": "General Juan Madariaga"},
    "Mar del Plata": {"lat": -38.0055, "lon": -57.5562, "zona": "Costa Atlántica", "cuenca": "Arroyos La Tapera, El Barco y Mar Chiquita", "cabecera": "Mar del Plata"},
    "La Costa": {"lat": -36.5700, "lon": -56.6900, "zona": "Costa Atlántica", "cuenca": "Cordón de Dunas y Litoral Marítimo", "cabecera": "Mar del Tuyú"},
    "Lobería": {"lat": -38.1600, "lon": -58.7800, "zona": "Costa Atlántica", "cuenca": "Río Quequén Grande y Arroyo El Moro", "cabecera": "Lobería"},
    "Maipú": {"lat": -36.8600, "lon": -57.8800, "zona": "Costa Atlántica", "cuenca": "Canal 2 / Cuenca Litoral deprimida", "cabecera": "Maipú"},
    "Mar Chiquita": {"lat": -37.4500, "lon": -57.7300, "zona": "Costa Atlántica", "cuenca": "Albúfera de Mar Chiquita / Arroyos de Tandilia", "cabecera": "Coronel Vidal"},
    "Necochea": {"lat": -38.5473, "lon": -58.7368, "zona": "Costa Atlántica", "cuenca": "Río Quequén Grande y Vertiente Marítima", "cabecera": "Necochea"},
    "Pinamar": {"lat": -35.3619, "lon": -56.8628, "zona": "Costa Atlántica", "cuenca": "Duna Costera y Vertiente Marítima", "cabecera": "Pinamar"},
    "San Cayetano": {"lat": -38.3500, "lon": -59.6100, "zona": "Costa Atlántica", "cuenca": "Arroyo Cristiano Muerto / Vertiente Sur", "cabecera": "San Cayetano"},
    "Villa Gesell": {"lat": -37.2639, "lon": -56.9731, "zona": "Costa Atlántica", "cuenca": "Cordón Medanoso Litoral", "cabecera": "Villa Gesell"},

    # --- Sur y Sudoeste ---
    "Adolfo Alsina": {"lat": -37.1800, "lon": -62.7600, "zona": "Sur", "cuenca": "Lago Epecuén / Lagunas Encadenadas del Oeste", "cabecera": "Carhué"},
    "Adolfo Gonzales Chaves": {"lat": -38.0300, "lon": -60.0900, "zona": "Sur", "cuenca": "Arroyo Cortaderas / Vertiente Sur", "cabecera": "Gonzales Chaves"},
    "Bahía Blanca": {"lat": -38.7196, "lon": -62.2724, "zona": "Sur", "cuenca": "Arroyo Napostá Grande y Estuario de Bahía Blanca", "cabecera": "Bahía Blanca"},
    "Carmen de Patagones": {"lat": -40.7986, "lon": -62.9867, "zona": "Sur", "cuenca": "Valle Inferior del Río Negro", "cabecera": "Carmen de Patagones"},
    "Coronel Dorrego": {"lat": -38.7200, "lon": -61.2800, "zona": "Sur", "cuenca": "Río Quequén Salado", "cabecera": "Coronel Dorrego"},
    "Coronel Pringles": {"lat": -37.9800, "lon": -61.3500, "zona": "Sur", "cuenca": "Arroyo Pillahuincó / Sistema Ventania", "cabecera": "Coronel Pringles"},
    "Coronel Rosales": {"lat": -38.8800, "lon": -62.0800, "zona": "Sur", "cuenca": "Estuario de Bahía Blanca", "cabecera": "Punta Alta"},
    "Coronel Suárez": {"lat": -37.4547, "lon": -61.9333, "zona": "Sur", "cuenca": "Cuenca Arroyo Sauce Corto / Ventania", "cabecera": "Coronel Suárez"},
    "Monte Hermoso": {"lat": -38.9800, "lon": -61.3000, "zona": "Sur", "cuenca": "Río Sauce Grande / Costa Sur", "cabecera": "Monte Hermoso"},
    "Puán": {"lat": -37.5400, "lon": -62.7700, "zona": "Sur", "cuenca": "Laguna de Puán / Sistema de Ventania", "cabecera": "Puán"},
    "Saavedra": {"lat": -37.6000, "lon": -62.4100, "zona": "Sur", "cuenca": "Arroyo Pigüé / Cordón de Ventania", "cabecera": "Pigüé"},
    "Tornquist": {"lat": -38.1000, "lon": -62.2200, "zona": "Sur", "cuenca": "Cuenca Alta Río Sauce Grande y Sierra de la Ventana", "cabecera": "Tornquist"},
    "Tres Arroyos": {"lat": -38.3739, "lon": -60.2798, "zona": "Sur", "cuenca": "Arroyos del Medio, Orellano y Seco", "cabecera": "Tres Arroyos"},
    "Villarino": {"lat": -38.8300, "lon": -62.6900, "zona": "Sur", "cuenca": "Valle del Río Colorado / Cuenca Austral", "cabecera": "Médanos"}
}

# -----------------------------------------------------------------------------
# 2. CONSULTA A LA API DE OPEN-METEO
# -----------------------------------------------------------------------------
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"

def fetch_open_meteo(lat: float, lon: float, timeout_sec: int = 6) -> Optional[Dict[str, Any]]:
    """
    Consulta la API pública de Open-Meteo con past_hours=48 y forecast_days=3.
    """
    params = {
        "latitude": lat,
        "longitude": lon,
        "hourly": "precipitation,precipitation_probability,wind_gusts_10m",
        "current": "precipitation",
        "past_hours": 48,
        "forecast_days": 3,
        "timezone": "America/Argentina/Buenos_Aires"
    }
    try:
        response = requests.get(OPEN_METEO_URL, params=params, timeout=timeout_sec)
        response.raise_for_status()
        return response.json()
    except Exception as exc:
        return None


# -----------------------------------------------------------------------------
# 3. PROCESAMIENTO CON PANDAS Y SERIES TEMPORALES
# -----------------------------------------------------------------------------
def process_weather_dataframe(raw_data: Dict[str, Any]) -> pd.DataFrame:
    hourly = raw_data.get("hourly", {})
    df = pd.DataFrame({
        "time": pd.to_datetime(hourly.get("time", [])),
        "precipitation": hourly.get("precipitation", []),
        "precipitation_probability": hourly.get("precipitation_probability", []),
        "wind_gusts_10m": hourly.get("wind_gusts_10m", [])
    })
    return df


def calculate_hydrometric_metrics(df: pd.DataFrame) -> Dict[str, Any]:
    if df.empty:
        return {
            "rain_past_24h": 0.0,
            "rain_past_48h": 0.0,
            "rain_forecast_24h": 0.0,
            "rain_forecast_48h": 0.0,
            "rain_forecast_72h": 0.0,
            "peak_past_24h": 0.0,
            "peak_past_24h_time": "Sin registros",
            "soil_saturation_level": "Baja",
            "past_24h_narrative": "Sin precipitaciones registradas en las últimas 24 horas.",
            "peak_hourly_forecast": 0.0,
            "peak_hourly_time": "Sin registros",
            "max_wind_gusts": 0.0,
            "max_prob_pct": 0
        }

    now_local = pd.Timestamp.now(tz="America/Argentina/Buenos_Aires").tz_localize(None)

    if "time" in df.columns:
        past_mask = df["time"] <= now_local
        future_mask = df["time"] > now_local

        if past_mask.sum() < 24:
            past_mask = df.index < 48
            future_mask = df.index >= 48

        df_past = df[past_mask]
        df_future = df[future_mask]
    else:
        df_past = df.iloc[:48]
        df_future = df.iloc[48:]

    # --- ANÁLISIS RETROSPECTIVO (ÚLTIMAS 24H) ---
    past_24_slice = df_past.tail(24)
    rain_past_24h = float(past_24_slice["precipitation"].sum())
    rain_past_48h = float(df_past["precipitation"].sum())

    if not past_24_slice.empty and "precipitation" in past_24_slice.columns and past_24_slice["precipitation"].max() > 0:
        peak_past_idx = past_24_slice["precipitation"].idxmax()
        peak_past_24h = float(past_24_slice.loc[peak_past_idx, "precipitation"])
        peak_past_time_val = past_24_slice.loc[peak_past_idx, "time"]
        peak_past_time_str = peak_past_time_val.strftime("%d/%m %H:00 hs") if isinstance(peak_past_time_val, pd.Timestamp) else str(peak_past_time_val)
    else:
        peak_past_24h = 0.0
        peak_past_time_str = "Sin picos significativos"

    # Nivel de saturación antecedente del suelo
    if rain_past_48h > 60:
        soil_saturation = "Extrema"
    elif rain_past_48h > 35:
        soil_saturation = "Alta"
    elif rain_past_48h > 15:
        soil_saturation = "Moderada"
    else:
        soil_saturation = "Baja"

    # Narrativa hidrometeorológica de las últimas 24h
    if rain_past_24h >= 70:
        narrative = f"EVENTO CRÍTICO: Se registraron {round(rain_past_24h, 1)} mm en 24h con pico de {round(peak_past_24h, 1)} mm/h ({peak_past_time_str}). Capacidad de absorción sobrepasada."
    elif rain_past_24h >= 40:
        narrative = f"PRECIPITACIONES INTENSAS: Acumulado de {round(rain_past_24h, 1)} mm en 24h (pico de {round(peak_past_24h, 1)} mm/h a las {peak_past_time_str}). Suelo con alta saturación."
    elif rain_past_24h >= 15:
        narrative = f"LLUVIAS MODERADAS: {round(rain_past_24h, 1)} mm acumulados en 24h. Aniegos localizados temporarios en zonas bajas."
    elif rain_past_24h > 0:
        narrative = f"LLUVIAS LIGERAS: Apenas {round(rain_past_24h, 1)} mm acumulados en 24h. Escurrimiento normal sin saturación."
    else:
        narrative = "CONDICIÓN SECA: Sin lluvias en las últimas 24 horas. Cuencas en régimen de estiaje o nivel base normal."

    # --- VENTANAS DE PRONÓSTICO (24h, 48h, 72h) ---
    future_24_slice = df_future.head(24)
    future_48_slice = df_future.head(48)
    future_72_slice = df_future.head(72)

    rain_forecast_24h = float(future_24_slice["precipitation"].sum()) if not future_24_slice.empty else 0.0
    rain_forecast_48h = float(future_48_slice["precipitation"].sum()) if not future_48_slice.empty else 0.0
    rain_forecast_72h = float(future_72_slice["precipitation"].sum()) if not future_72_slice.empty else 0.0

    if not future_72_slice.empty and "precipitation" in future_72_slice.columns:
        peak_idx = future_72_slice["precipitation"].idxmax()
        peak_hourly = float(future_72_slice.loc[peak_idx, "precipitation"])
        peak_time_val = future_72_slice.loc[peak_idx, "time"]
        peak_time_str = peak_time_val.strftime("%d/%m %H:00 hs") if isinstance(peak_time_val, pd.Timestamp) else str(peak_time_val)
        max_wind = float(future_72_slice["wind_gusts_10m"].max())
        max_prob = int(future_72_slice["precipitation_probability"].max()) if "precipitation_probability" in future_72_slice.columns else 0
    else:
        peak_hourly = 0.0
        peak_time_str = "Sin picos previstos"
        max_wind = 0.0
        max_prob = 0

    return {
        "rain_past_24h": round(rain_past_24h, 1),
        "rain_past_48h": round(rain_past_48h, 1),
        "rain_forecast_24h": round(rain_forecast_24h, 1),
        "rain_forecast_48h": round(rain_forecast_48h, 1),
        "rain_forecast_72h": round(rain_forecast_72h, 1),
        "peak_past_24h": round(peak_past_24h, 1),
        "peak_past_24h_time": peak_past_time_str,
        "soil_saturation_level": soil_saturation,
        "past_24h_narrative": narrative,
        "peak_hourly_forecast": round(peak_hourly, 1),
        "peak_hourly_time": peak_time_str,
        "max_wind_gusts": round(max_wind, 1),
        "max_prob_pct": max_prob
    }


# -----------------------------------------------------------------------------
# 4. MATRIZ DE UMBRALES DE RIESGO HIDROMETEOROLÓGICO
# -----------------------------------------------------------------------------
def evaluate_risk(metrics: Dict[str, Any]) -> Dict[str, Any]:
    r24 = metrics["rain_past_24h"]
    r72 = metrics["rain_forecast_72h"]
    p_hora = metrics["peak_hourly_forecast"]
    w_max = metrics.get("max_wind_gusts", 0.0)

    # 1. Criterio ROJO (Lluvia o Viento >= 90 km/h)
    if r24 > 70.0 or r72 > 100.0 or p_hora > 50.0 or w_max >= 90.0:
        return {
            "level": "ROJO",
            "color_hex": "#DC2626",
            "severity_rank": 3,
            "badge": "Peligro / Emergencia",
            "impact": "Inundaciones generalizadas o temporal severo de viento (>=90 km/h) con riesgo de voladura de techos y evacuaciones requeridas.",
            "operational_action": "Activación inmediata del COE (Comité de Operaciones de Emergencias), despliegue de Defensa Civil y apertura de centros de evacuados."
        }

    # 2. Criterio NARANJA (Lluvia o Viento 70-89.9 km/h)
    if (40.0 <= r24 <= 70.0) or (60.0 <= r72 <= 100.0) or (p_hora > 35.0) or (w_max >= 70.0):
        return {
            "level": "NARANJA",
            "color_hex": "#EA580C",
            "severity_rank": 2,
            "badge": "Preparación / Alerta",
            "impact": "Desborde pluvial de arroyos/canales, saturación del suelo o ráfagas fuertes (70-89 km/h) con caída de ramas y afectación eléctrica.",
            "operational_action": "Alistamiento de cuadrillas de Defensa Civil y Arbolado, inspección urgente de sumideros y guardia activa en áreas críticas."
        }

    # 3. Criterio AMARILLO (Lluvia o Viento 50-69.9 km/h)
    if (15.0 <= r24 < 40.0) or (20.0 <= r72 < 60.0) or (p_hora > 20.0) or (w_max >= 50.0):
        return {
            "level": "AMARILLO",
            "color_hex": "#EAB308",
            "severity_rank": 1,
            "badge": "Atención / Vigilancia",
            "impact": "Aniegos temporarios en zonas bajas urbanas o vientos intensos (50-69 km/h) con precaución en circulación vehicular.",
            "operational_action": "Monitoreo continuo de radares meteorológicos y ráfagas, limpieza preventiva de alcantarillas y patrullaje preventivo."
        }

    # 4. Criterio VERDE
    return {
        "level": "VERDE",
        "color_hex": "#16A34A",
        "severity_rank": 0,
        "badge": "Normal / Sin Riesgo",
        "impact": "Sin eventos hidrometeorológicos ni eólicos de relevancia operativa (lluvia < 15 mm y ráfagas < 50 km/h).",
        "operational_action": "Régimen ordinario de vigilancia y mantenimiento regular del sistema de drenaje."
    }


# -----------------------------------------------------------------------------
# 5. SALA DE COMUNICACIÓN DEL RIESGO
# -----------------------------------------------------------------------------
def generate_risk_communication(
    muni_name: str,
    muni_info: Dict[str, Any],
    metrics: Dict[str, Any],
    risk: Dict[str, Any],
    channel: str = "whatsapp"
) -> str:
    level = risk["level"]
    emoji_alert = {
        "ROJO": "🚨🔴 [ALERTA ROJA - MÁXIMA GRAVEDAD] 🔴🚨",
        "NARANJA": "⚠️🟠 [ALERTA NARANJA - PREPARACIÓN] 🟠⚠️",
        "AMARILLO": "🟡 [ALERTA AMARILLA - ATENCIÓN] 🟡",
        "VERDE": "🟢 [CONDICIÓN VERDE - NORMALIDAD] 🟢"
    }.get(level, "⚠️")

    date_str = datetime.now().strftime("%d/%m/%Y - %H:%M hs")

    if level == "ROJO":
        recs = [
            "⛔ PERMANEZCA EN LUGAR SEGURO. Evite totalmente transitar en auto o a pie.",
            "🚫 NO intente cruzar calles anegadas, arroyos crecidos ni puentes con agua.",
            "🔌 Corte preventivamente el suministro eléctrico y de gas si ingresa agua a su hogar.",
            "📦 Tenga lista mochila de emergencia (documentación, linterna, medicación y agua potable).",
            "📞 Manténgase comunicado con las autoridades locales y acate órdenes de evacuación."
        ]
    elif level == "NARANJA":
        recs = [
            "🏠 Evite salir a la vía pública durante el pico de tormenta.",
            "🗑️ NO saque residuos a la calle ni coloque bolsas sobre bocas de tormenta.",
            "🚗 Retire vehículos de zonas bajas, pasos bajo nivel o proximidades de arroyos.",
            "🪟 Asegure chapas, toldos, macetas y objetos que puedan ser desplazados por viento.",
            "⚠️ Conduzca con extrema precaución: distancia de frenado y luces bajas encendidas."
        ]
    elif level == "AMARILLO":
        recs = [
            "👀 Manténgase atento a los comunicados oficiales de Defensa Civil.",
            "🧹 Limpie canaletas, bajantes y desagües particulares.",
            "⚡ Evite circular por áreas con antecedentes de anegamiento temporal.",
            "🌳 No se resguarde bajo postes de luz ni árboles añosos durante ráfagas."
        ]
    else:
        recs = [
            "✅ Sistema de drenaje pluvial operando sin sobrecarga.",
            "♻️ Mantenga limpias las veredas y respete horarios de recolección de residuos."
        ]

    recs_formatted = "\n".join([f"• {r}" for r in recs])

    sat_suelo = metrics.get('soil_saturation_level', 'Baja')
    p24_narrative = metrics.get('past_24h_narrative', '')
    f24 = metrics.get('rain_forecast_24h', 0.0)
    f48 = metrics.get('rain_forecast_48h', 0.0)
    f72 = metrics.get('rain_forecast_72h', 0.0)
    p24_pico = metrics.get('peak_past_24h', 0.0)
    p24_time = metrics.get('peak_past_24h_time', 'N/D')

    if channel == "telegram":
        return f"""<b>{emoji_alert}</b>
<b>SISTEMA DE ALERTA TEMPRANA PLUVIOMÉTRICA (SATP-BA)</b>
<i>Provincia de Buenos Aires · Reporte Oficial</i>
━━━━━━━━━━━━━━━━━━━━━
📍 <b>Municipio:</b> {muni_name} ({muni_info.get('zona', 'PBA')})
💧 <b>Cuenca Hidrográfica:</b> {muni_info.get('cuenca', 'N/D')}
🕒 <b>Emisión:</b> {date_str}

⏱️ <b>DIAGNÓSTICO RETROSPECTIVO (ÚLTIMAS 24H):</b>
• Lluvia caída (24h): <b>{metrics['rain_past_24h']} mm</b> (Pico: {p24_pico} mm/h a las {p24_time})
• Saturación del suelo: <b>{sat_suelo}</b> (Acumulado 48h: {metrics['rain_past_48h']} mm)
• Estado: <i>{p24_narrative}</i>

🔮 <b>VENTANAS DE PRONÓSTICO PREDICTIVO:</b>
• Próximas 24 horas: <b>{f24} mm</b>
• Próximas 48 horas: <b>{f48} mm</b>
• Próximas 72 horas: <b>{f72} mm</b>
• Pico horario máximo: <b>{metrics['peak_hourly_forecast']} mm/h</b> ({metrics['peak_hourly_time']})
• Ráfagas máximas previstas: <b>{metrics['max_wind_gusts']} km/h</b>
• Probabilidad de precipitaciones: <b>{metrics['max_prob_pct']}%</b>

⚠️ <b>IMPACTO ESTIMADO EN EL TERRITORIO:</b>
{risk['impact']}

📋 <b>RECOMENDACIONES OFICIALES DE AUTOPROTECCIÓN:</b>
{recs_formatted}

🚨 <b>LÍNEAS OFICIALES DE EMERGENCIA (Gratuitas):</b>
☎️ <b>Defensa Civil:</b> 103
🚑 <b>SAME:</b> 107
🚒 <b>Bomberos:</b> 100
👮 <b>Policía:</b> 911
━━━━━━━━━━━━━━━━━━━━━
<i>Dirección Provincial de Defensa Civil · SATP-BA</i>"""

    return f"""*{emoji_alert}*
*SISTEMA DE ALERTA TEMPRANA PLUVIOMÉTRICA (SATP-BA)*
_Provincia de Buenos Aires · Comunicado Oficial_
─────────────────────
📍 *Municipio:* {muni_name} ({muni_info.get('zona', 'PBA')})
💧 *Cuenca:* {muni_info.get('cuenca', 'N/D')}
🕒 *Fecha/Hora de Emisión:* {date_str}

⏱️ *¿QUÉ SUCEDIÓ EN LAS ÚLTIMAS 24 HORAS?*
• Lluvia registrada: *{metrics['rain_past_24h']} mm* (Pico: {p24_pico} mm/h a las {p24_time})
• Saturación antecedente del suelo: *{sat_suelo}* (Acumulado 48h: {metrics['rain_past_48h']} mm)
• Diagnóstico: _{p24_narrative}_

🔮 *VENTANAS DE PRONÓSTICO PREDICTIVO:*
• Próximas 24 horas: *{f24} mm*
• Próximas 48 horas: *{f48} mm*
• Próximas 72 horas: *{f72} mm*
• Pico horario esperado: *{metrics['peak_hourly_forecast']} mm/h* ({metrics['peak_hourly_time']})
• Ráfagas de viento asociadas: *{metrics['max_wind_gusts']} km/h*
• Probabilidad: *{metrics['max_prob_pct']}%*

⚠️ *IMPACTO ESPERADO:*
{risk['impact']}

🛡️ *ACCIÓN OPERATIVA RECOMENDADA:*
{risk['operational_action']}

📋 *MEDIDAS DE AUTOPROTECCIÓN A LA POBLACIÓN:*
{recs_formatted}

🚨 *LÍNEAS DE ASISTENCIA Y CONTACTO DIRECTO:*
📞 Defensa Civil: *103*
🚑 SAME: *107*
🚒 Bomberos: *100*
👮 Policía: *911*
─────────────────────
_Difundir exclusivamente por canales oficiales de Defensa Civil y Municipio._"""
