export interface VenezuelaState {
  id: string;
  name: string;
}

export interface VenezuelaMunicipality {
  id: string;
  name: string;
  state_id: string;
}

export const VENEZUELA_STATES: VenezuelaState[] = [
  { id: 'AMA', name: 'Amazonas' },
  { id: 'ANZ', name: 'Anzoátegui' },
  { id: 'APU', name: 'Apure' },
  { id: 'ARA', name: 'Aragua' },
  { id: 'BAR', name: 'Barinas' },
  { id: 'BOL', name: 'Bolívar' },
  { id: 'CAR', name: 'Carabobo' },
  { id: 'COJ', name: 'Cojedes' },
  { id: 'DEL', name: 'Delta Amacuro' },
  { id: 'DC',  name: 'Distrito Capital' },
  { id: 'FAL', name: 'Falcón' },
  { id: 'GUA', name: 'Guárico' },
  { id: 'VAR', name: 'La Guaira' },
  { id: 'LAR', name: 'Lara' },
  { id: 'MER', name: 'Mérida' },
  { id: 'MIR', name: 'Miranda' },
  { id: 'MON', name: 'Monagas' },
  { id: 'NVE', name: 'Nueva Esparta' },
  { id: 'POR', name: 'Portuguesa' },
  { id: 'SUC', name: 'Sucre' },
  { id: 'TAC', name: 'Táchira' },
  { id: 'TRU', name: 'Trujillo' },
  { id: 'YAR', name: 'Yaracuy' },
  { id: 'ZUL', name: 'Zulia' }
].sort((a, b) => a.name.localeCompare(b.name));

export const VENEZUELA_MUNICIPALITIES: VenezuelaMunicipality[] = [
  // Amazonas
  { id: 'AMA-ALTO_ORINOCO', name: 'Alto Orinoco', state_id: 'AMA' },
  { id: 'AMA-ATABAPO', name: 'Atabapo', state_id: 'AMA' },
  { id: 'AMA-ATURES', name: 'Atures', state_id: 'AMA' },
  { id: 'AMA-AUTANA', name: 'Autana', state_id: 'AMA' },
  { id: 'AMA-MANAPIARE', name: 'Manapiare', state_id: 'AMA' },
  { id: 'AMA-MAROA', name: 'Maroa', state_id: 'AMA' },
  { id: 'AMA-RIO_NEGRO', name: 'Río Negro', state_id: 'AMA' },

  // Anzoátegui
  { id: 'ANZ-ANACO', name: 'Anaco', state_id: 'ANZ' },
  { id: 'ANZ-ARAGUA', name: 'Aragua', state_id: 'ANZ' },
  { id: 'ANZ-URBANEJA', name: 'Diego Bautista Urbaneja', state_id: 'ANZ' },
  { id: 'ANZ-PENALVER', name: 'Fernando de Peñalver', state_id: 'ANZ' },
  { id: 'ANZ-MIRANDA', name: 'Francisco de Miranda', state_id: 'ANZ' },
  { id: 'ANZ-CARVAJAL', name: 'Francisco del Carmen Carvajal', state_id: 'ANZ' },
  { id: 'ANZ-GUANTA', name: 'Guanta', state_id: 'ANZ' },
  { id: 'ANZ-INDEPENDENCIA', name: 'Independencia', state_id: 'ANZ' },
  { id: 'ANZ-MONAGAS', name: 'José Gregorio Monagas', state_id: 'ANZ' },
  { id: 'ANZ-SOTILLO', name: 'Juan Antonio Sotillo', state_id: 'ANZ' },
  { id: 'ANZ-CAJIGAL', name: 'Juan Manuel Cajigal', state_id: 'ANZ' },
  { id: 'ANZ-LIBERTAD', name: 'Libertad', state_id: 'ANZ' },
  { id: 'ANZ-BRUZUAL', name: 'Manuel Ezequiel Bruzual', state_id: 'ANZ' },
  { id: 'ANZ-FREITES', name: 'Pedro María Freites', state_id: 'ANZ' },
  { id: 'ANZ-PIRITU', name: 'Píritu', state_id: 'ANZ' },
  { id: 'ANZ-GUANIPA', name: 'San José de Guanipa', state_id: 'ANZ' },
  { id: 'ANZ-CAPISTRANO', name: 'San Juan de Capistrano', state_id: 'ANZ' },
  { id: 'ANZ-SANTA_ANA', name: 'Santa Ana', state_id: 'ANZ' },
  { id: 'ANZ-BOLIVAR', name: 'Simón Bolívar', state_id: 'ANZ' },
  { id: 'ANZ-RODRIGUEZ', name: 'Simón Rodríguez', state_id: 'ANZ' },
  { id: 'ANZ-MCGREGOR', name: 'Sir Arthur McGregor', state_id: 'ANZ' },

  // Apure
  { id: 'APU-ACHAGUAS', name: 'Achaguas', state_id: 'APU' },
  { id: 'APU-BIRUACA', name: 'Biruaca', state_id: 'APU' },
  { id: 'APU-MUNOZ', name: 'Muñoz', state_id: 'APU' },
  { id: 'APU-PAEZ', name: 'Páez', state_id: 'APU' },
  { id: 'APU-CAMEJO', name: 'Pedro Camejo', state_id: 'APU' },
  { id: 'APU-GALLEGOS', name: 'Rómulo Gallegos', state_id: 'APU' },
  { id: 'APU-SAN_FERNANDO', name: 'San Fernando', state_id: 'APU' },

  // Aragua
  { id: 'ARA-BOLIVAR', name: 'Bolívar', state_id: 'ARA' },
  { id: 'ARA-CAMATAGUA', name: 'Camatagua', state_id: 'ARA' },
  { id: 'ARA-ALCANTARA', name: 'Francisco Linares Alcántara', state_id: 'ARA' },
  { id: 'ARA-GIRARDOT', name: 'Girardot', state_id: 'ARA' },
  { id: 'ARA-LAMAS', name: 'José Ángel Lamas', state_id: 'ARA' },
  { id: 'ARA-RIBAS', name: 'José Félix Ribas', state_id: 'ARA' },
  { id: 'ARA-REVENGA', name: 'José Rafael Revenga', state_id: 'ARA' },
  { id: 'ARA-LIBERTADOR', name: 'Libertador', state_id: 'ARA' },
  { id: 'ARA-IRAGORRY', name: 'Mario Briceño Iragorry', state_id: 'ARA' },
  { id: 'ARA-OCUMARE', name: 'Ocumare de la Costa de Oro', state_id: 'ARA' },
  { id: 'ARA-CASIMIRO', name: 'San Casimiro', state_id: 'ARA' },
  { id: 'ARA-SEBASTIAN', name: 'San Sebastián', state_id: 'ARA' },
  { id: 'ARA-MARINO', name: 'Santiago Mariño', state_id: 'ARA' },
  { id: 'ARA-MICHELENA', name: 'Santos Michelena', state_id: 'ARA' },
  { id: 'ARA-SUCRE', name: 'Sucre', state_id: 'ARA' },
  { id: 'ARA-TOVAR', name: 'Tovar', state_id: 'ARA' },
  { id: 'ARA-URDANETA', name: 'Urdaneta', state_id: 'ARA' },
  { id: 'ARA-ZAMORA', name: 'Zamora', state_id: 'ARA' },

  // Barinas
  { id: 'BAR-ARVELO', name: 'Alberto Arvelo Torrealba', state_id: 'BAR' },
  { id: 'BAR-BLANCO', name: 'Andrés Eloy Blanco', state_id: 'BAR' },
  { id: 'BAR-SUCRE', name: 'Antonio José de Sucre', state_id: 'BAR' },
  { id: 'BAR-ARISMENDI', name: 'Arismendi', state_id: 'BAR' },
  { id: 'BAR-BARINAS', name: 'Barinas', state_id: 'BAR' },
  { id: 'BAR-BOLIVAR', name: 'Bolívar', state_id: 'BAR' },
  { id: 'BAR-PAREDES', name: 'Cruz Paredes', state_id: 'BAR' },
  { id: 'BAR-ZAMORA', name: 'Ezequiel Zamora', state_id: 'BAR' },
  { id: 'BAR-OBISPOS', name: 'Obispos', state_id: 'BAR' },
  { id: 'BAR-PEDRAZA', name: 'Pedraza', state_id: 'BAR' },
  { id: 'BAR-ROJAS', name: 'Rojas', state_id: 'BAR' },
  { id: 'BAR-SOSA', name: 'Sosa', state_id: 'BAR' },

  // Bolívar
  { id: 'BOL-ANGOSTURA', name: 'Angostura', state_id: 'BOL' },
  { id: 'BOL-ORINOCO', name: 'Angostura del Orinoco', state_id: 'BOL' },
  { id: 'BOL-CARONI', name: 'Caroní', state_id: 'BOL' },
  { id: 'BOL-CEDENO', name: 'Cedeño', state_id: 'BOL' },
  { id: 'BOL-CALLAO', name: 'El Callao', state_id: 'BOL' },
  { id: 'BOL-GRAN_SABANA', name: 'Gran Sabana', state_id: 'BOL' },
  { id: 'BOL-CHIEN', name: 'Padre Pedro Chien', state_id: 'BOL' },
  { id: 'BOL-PIAR', name: 'Piar', state_id: 'BOL' },
  { id: 'BOL-ROSCIO', name: 'Roscio', state_id: 'BOL' },
  { id: 'BOL-SIFONTES', name: 'Sifontes', state_id: 'BOL' },
  { id: 'BOL-SUCRE', name: 'Sucre', state_id: 'BOL' },

  // Carabobo
  { id: 'CAR-BEJUMA', name: 'Bejuma', state_id: 'CAR' },
  { id: 'CAR-ARVELO', name: 'Carlos Arvelo', state_id: 'CAR' },
  { id: 'CAR-IBARRA', name: 'Diego Ibarra', state_id: 'CAR' },
  { id: 'CAR-GUACARA', name: 'Guacara', state_id: 'CAR' },
  { id: 'CAR-MORA', name: 'Juan José Mora', state_id: 'CAR' },
  { id: 'CAR-LIBERTADOR', name: 'Libertador', state_id: 'CAR' },
  { id: 'CAR-GUAYOS', name: 'Los Guayos', state_id: 'CAR' },
  { id: 'CAR-MIRANDA', name: 'Miranda', state_id: 'CAR' },
  { id: 'CAR-MONTALBAN', name: 'Montalbán', state_id: 'CAR' },
  { id: 'CAR-NAGUANAGUA', name: 'Naguanagua', state_id: 'CAR' },
  { id: 'CAR-PUERTO_CABELLO', name: 'Puerto Cabello', state_id: 'CAR' },
  { id: 'CAR-SAN_DIEGO', name: 'San Diego', state_id: 'CAR' },
  { id: 'CAR-SAN_JOAQUIN', name: 'San Joaquín', state_id: 'CAR' },
  { id: 'CAR-VALENCIA', name: 'Valencia', state_id: 'CAR' },

  // Cojedes
  { id: 'COJ-ANZOATEGUI', name: 'Anzoátegui', state_id: 'COJ' },
  { id: 'COJ-TINAQUILLO', name: 'Tinaquillo', state_id: 'COJ' },
  { id: 'COJ-GIRARDOT', name: 'Girardot', state_id: 'COJ' },
  { id: 'COJ-BLANCO', name: 'Lima Blanco', state_id: 'COJ' },
  { id: 'COJ-PAO', name: 'Pao de San Juan Bautista', state_id: 'COJ' },
  { id: 'COJ-RICAURTE', name: 'Ricaurte', state_id: 'COJ' },
  { id: 'COJ-GALLEGOS', name: 'Rómulo Gallegos', state_id: 'COJ' },
  { id: 'COJ-SAN_CARLOS', name: 'San Carlos', state_id: 'COJ' },
  { id: 'COJ-TINACO', name: 'Tinaco', state_id: 'COJ' },

  // Delta Amacuro
  { id: 'DEL-DIAZ', name: 'Antonio Díaz', state_id: 'DEL' },
  { id: 'DEL-CASACOIMA', name: 'Casacoima', state_id: 'DEL' },
  { id: 'DEL-PEDERNALES', name: 'Pedernales', state_id: 'DEL' },
  { id: 'DEL-TUCUPITA', name: 'Tucupita', state_id: 'DEL' },

  // Distrito Capital
  { id: 'DC-LIBERTADOR', name: 'Libertador', state_id: 'DC' },

  // Falcón
  { id: 'FAL-ACOSTA', name: 'Acosta', state_id: 'FAL' },
  { id: 'FAL-BOLIVAR', name: 'Bolívar', state_id: 'FAL' },
  { id: 'FAL-BUCHIVACOA', name: 'Buchivacoa', state_id: 'FAL' },
  { id: 'FAL-MANAURE', name: 'Cacique Manaure', state_id: 'FAL' },
  { id: 'FAL-CARIRUBANA', name: 'Carirubana', state_id: 'FAL' },
  { id: 'FAL-COLINA', name: 'Colina', state_id: 'FAL' },
  { id: 'FAL-DABAJURO', name: 'Dabajuro', state_id: 'FAL' },
  { id: 'FAL-DEMOCRACIA', name: 'Democracia', state_id: 'FAL' },
  { id: 'FAL-FALCON', name: 'Falcón', state_id: 'FAL' },
  { id: 'FAL-FEDERACION', name: 'Federación', state_id: 'FAL' },
  { id: 'FAL-JACURA', name: 'Jacura', state_id: 'FAL' },
  { id: 'FAL-LOS_TAQUES', name: 'Los Taques', state_id: 'FAL' },
  { id: 'FAL-MAUROA', name: 'Mauroa', state_id: 'FAL' },
  { id: 'FAL-MIRANDA', name: 'Miranda', state_id: 'FAL' },
  { id: 'FAL-ITURRIZA', name: 'Monseñor Iturriza', state_id: 'FAL' },
  { id: 'FAL-PALMASOLA', name: 'Palmasola', state_id: 'FAL' },
  { id: 'FAL-PETIT', name: 'Petit', state_id: 'FAL' },
  { id: 'FAL-PIRITU', name: 'Píritu', state_id: 'FAL' },
  { id: 'FAL-SAN_FRANCISCO', name: 'San Francisco', state_id: 'FAL' },
  { id: 'FAL-SILVA', name: 'Silva', state_id: 'FAL' },
  { id: 'FAL-SUCRE', name: 'Sucre', state_id: 'FAL' },
  { id: 'FAL-TOCOPERO', name: 'Tocópero', state_id: 'FAL' },
  { id: 'FAL-UNION', name: 'Unión', state_id: 'FAL' },
  { id: 'FAL-URUMACO', name: 'Urumaco', state_id: 'FAL' },
  { id: 'FAL-ZAMORA', name: 'Zamora', state_id: 'FAL' },

  // Guárico
  { id: 'GUA-CAMAGUAN', name: 'Camaguán', state_id: 'GUA' },
  { id: 'GUA-CHAGUARAMAS', name: 'Chaguaramas', state_id: 'GUA' },
  { id: 'GUA-SOCORRO', name: 'El Socorro', state_id: 'GUA' },
  { id: 'GUA-MIRANDA', name: 'Francisco de Miranda', state_id: 'GUA' },
  { id: 'GUA-RIBAS', name: 'José Félix Ribas', state_id: 'GUA' },
  { id: 'GUA-MONAGAS', name: 'José Tadeo Monagas', state_id: 'GUA' },
  { id: 'GUA-ROSCIO', name: 'Juan Germán Roscio', state_id: 'GUA' },
  { id: 'GUA-MELLADO', name: 'Julián Mellado', state_id: 'GUA' },
  { id: 'GUA-MERCEDES', name: 'Las Mercedes', state_id: 'GUA' },
  { id: 'GUA-INFANTE', name: 'Leonardo Infante', state_id: 'GUA' },
  { id: 'GUA-ORTIZ', name: 'Ortiz', state_id: 'GUA' },
  { id: 'GUA-ZARAZA', name: 'Pedro Zaraza', state_id: 'GUA' },
  { id: 'GUA-GUAYABAL', name: 'San Gerónimo de Guayabal', state_id: 'GUA' },
  { id: 'GUA-GUARIBE', name: 'San José de Guaribe', state_id: 'GUA' },
  { id: 'GUA-IPIRE', name: 'Santa María de Ipire', state_id: 'GUA' },

  // La Guaira
  { id: 'VAR-VARGAS', name: 'Vargas', state_id: 'VAR' },

  // Lara
  { id: 'LAR-BLANCO', name: 'Andrés Eloy Blanco', state_id: 'LAR' },
  { id: 'LAR-CRESPO', name: 'Crespo', state_id: 'LAR' },
  { id: 'LAR-IRIBARREN', name: 'Iribarren', state_id: 'LAR' },
  { id: 'LAR-JIMENEZ', name: 'Jiménez', state_id: 'LAR' },
  { id: 'LAR-MORAN', name: 'Morán', state_id: 'LAR' },
  { id: 'LAR-PALAVECINO', name: 'Palavecino', state_id: 'LAR' },
  { id: 'LAR-PLANAS', name: 'Simón Planas', state_id: 'LAR' },
  { id: 'LAR-TORRES', name: 'Torres', state_id: 'LAR' },
  { id: 'LAR-URDANETA', name: 'Urdaneta', state_id: 'LAR' },

  // Mérida
  { id: 'MER-ADRIANI', name: 'Alberto Adriani', state_id: 'MER' },
  { id: 'MER-BELLO', name: 'Andrés Bello', state_id: 'MER' },
  { id: 'MER-PINTO', name: 'Antonio Pinto Salinas', state_id: 'MER' },
  { id: 'MER-ARICAGUA', name: 'Aricagua', state_id: 'MER' },
  { id: 'MER-CHACON', name: 'Arzobispo Chacón', state_id: 'MER' },
  { id: 'MER-CAMPO_ELIAS', name: 'Campo Elías', state_id: 'MER' },
  { id: 'MER-CARACCIOLO', name: 'Caracciolo Parra Olmedo', state_id: 'MER' },
  { id: 'MER-QUINTERO', name: 'Cardenal Quintero', state_id: 'MER' },
  { id: 'MER-GUARAQUE', name: 'Guaraque', state_id: 'MER' },
  { id: 'MER-SALAS', name: 'Julio César Salas', state_id: 'MER' },
  { id: 'MER-BRICENO', name: 'Justo Briceño', state_id: 'MER' },
  { id: 'MER-LIBERTADOR', name: 'Libertador', state_id: 'MER' },
  { id: 'MER-MIRANDA', name: 'Miranda', state_id: 'MER' },
  { id: 'MER-RAMOS', name: 'Obispo Ramos de Lora', state_id: 'MER' },
  { id: 'MER-NOGUERA', name: 'Padre Noguera', state_id: 'MER' },
  { id: 'MER-PUEBLO_LLANO', name: 'Pueblo Llano', state_id: 'MER' },
  { id: 'MER-RANGEL', name: 'Rangel', state_id: 'MER' },
  { id: 'MER-DAVILA', name: 'Rivas Dávila', state_id: 'MER' },
  { id: 'MER-MARQUINA', name: 'Santos Marquina', state_id: 'MER' },
  { id: 'MER-SUCRE', name: 'Sucre', state_id: 'MER' },
  { id: 'MER-TOVAR', name: 'Tovar', state_id: 'MER' },
  { id: 'MER-FEBRES', name: 'Tulio Febres Cordero', state_id: 'MER' },
  { id: 'MER-ZEA', name: 'Zea', state_id: 'MER' },

  // Miranda
  { id: 'MIR-ACEVEDO', name: 'Acevedo', state_id: 'MIR' },
  { id: 'MIR-BELLO', name: 'Andrés Bello', state_id: 'MIR' },
  { id: 'MIR-BARUTA', name: 'Baruta', state_id: 'MIR' },
  { id: 'MIR-BRION', name: 'Brión', state_id: 'MIR' },
  { id: 'MIR-BUROZ', name: 'Buroz', state_id: 'MIR' },
  { id: 'MIR-CARRIZAL', name: 'Carrizal', state_id: 'MIR' },
  { id: 'MIR-CHACAO', name: 'Chacao', state_id: 'MIR' },
  { id: 'MIR-ROJAS', name: 'Cristóbal Rojas', state_id: 'MIR' },
  { id: 'MIR-HATILLO', name: 'El Hatillo', state_id: 'MIR' },
  { id: 'MIR-GUAICAIPURO', name: 'Guaicaipuro', state_id: 'MIR' },
  { id: 'MIR-INDEPENDENCIA', name: 'Independencia', state_id: 'MIR' },
  { id: 'MIR-SALIAS', name: 'Los Salias', state_id: 'MIR' },
  { id: 'MIR-PAEZ', name: 'Páez', state_id: 'MIR' },
  { id: 'MIR-CASTILLO', name: 'Paz Castillo', state_id: 'MIR' },
  { id: 'MIR-GUAL', name: 'Pedro Gual', state_id: 'MIR' },
  { id: 'MIR-PLAZA', name: 'Plaza', state_id: 'MIR' },
  { id: 'MIR-BOLIVAR', name: 'Simón Bolívar', state_id: 'MIR' },
  { id: 'MIR-SUCRE', name: 'Sucre', state_id: 'MIR' },
  { id: 'MIR-LANDER', name: 'Tomás Lander', state_id: 'MIR' },
  { id: 'MIR-URDANETA', name: 'Urdaneta', state_id: 'MIR' },
  { id: 'MIR-ZAMORA', name: 'Zamora', state_id: 'MIR' },

  // Monagas
  { id: 'MON-ACOSTA', name: 'Acosta', state_id: 'MON' },
  { id: 'MON-AGUASAY', name: 'Aguasay', state_id: 'MON' },
  { id: 'MON-BOLIVAR', name: 'Bolívar', state_id: 'MON' },
  { id: 'MON-CARIPE', name: 'Caripe', state_id: 'MON' },
  { id: 'MON-CEDENO', name: 'Cedeño', state_id: 'MON' },
  { id: 'MON-ZAMORA', name: 'Ezequiel Zamora', state_id: 'MON' },
  { id: 'MON-LIBERTADOR', name: 'Libertador', state_id: 'MON' },
  { id: 'MON-MATURIN', name: 'Maturín', state_id: 'MON' },
  { id: 'MON-PIAR', name: 'Piar', state_id: 'MON' },
  { id: 'MON-PUNCERES', name: 'Punceres', state_id: 'MON' },
  { id: 'MON-SANTA_BARBARA', name: 'Santa Bárbara', state_id: 'MON' },
  { id: 'MON-SOTILLO', name: 'Sotillo', state_id: 'MON' },
  { id: 'MON-URACOA', name: 'Uracoa', state_id: 'MON' },

  // Nueva Esparta
  { id: 'NVE-ANTOLIN', name: 'Antolín del Campo', state_id: 'NVE' },
  { id: 'NVE-ARISMENDI', name: 'Arismendi', state_id: 'NVE' },
  { id: 'NVE-DIAZ', name: 'Díaz', state_id: 'NVE' },
  { id: 'NVE-GARCIA', name: 'García', state_id: 'NVE' },
  { id: 'NVE-GOMEZ', name: 'Gómez', state_id: 'NVE' },
  { id: 'NVE-MANEIRO', name: 'Maneiro', state_id: 'NVE' },
  { id: 'NVE-MARCANO', name: 'Marcano', state_id: 'NVE' },
  { id: 'NVE-MARINO', name: 'Mariño', state_id: 'NVE' },
  { id: 'NVE-MACANAO', name: 'Península de Macanao', state_id: 'NVE' },
  { id: 'NVE-TUBORES', name: 'Tubores', state_id: 'NVE' },
  { id: 'NVE-VILLALBA', name: 'Villalba', state_id: 'NVE' },

  // Portuguesa
  { id: 'POR-AGUA_BLANCA', name: 'Agua Blanca', state_id: 'POR' },
  { id: 'POR-ARAURE', name: 'Araure', state_id: 'POR' },
  { id: 'POR-ESTELLER', name: 'Esteller', state_id: 'POR' },
  { id: 'POR-GUANARE', name: 'Guanare', state_id: 'POR' },
  { id: 'POR-GUANARITO', name: 'Guanarito', state_id: 'POR' },
  { id: 'POR-UNDA', name: 'Monseñor José Vicente de Unda', state_id: 'POR' },
  { id: 'POR-OSPINO', name: 'Ospino', state_id: 'POR' },
  { id: 'POR-PAEZ', name: 'Páez', state_id: 'POR' },
  { id: 'POR-PAPELON', name: 'Papelón', state_id: 'POR' },
  { id: 'POR-BOCONOITO', name: 'San Genaro de Boconoíto', state_id: 'POR' },
  { id: 'POR-ONOTO', name: 'San Rafael de Onoto', state_id: 'POR' },
  { id: 'POR-SANTA_ROSALIA', name: 'Santa Rosalía', state_id: 'POR' },
  { id: 'POR-SUCRE', name: 'Sucre', state_id: 'POR' },
  { id: 'POR-TUREN', name: 'Turén', state_id: 'POR' },

  // Sucre
  { id: 'SUC-BLANCO', name: 'Andrés Eloy Blanco', state_id: 'SUC' },
  { id: 'SUC-MATA', name: 'Andrés Mata', state_id: 'SUC' },
  { id: 'SUC-ARISMENDI', name: 'Arismendi', state_id: 'SUC' },
  { id: 'SUC-BENITEZ', name: 'Benítez', state_id: 'SUC' },
  { id: 'SUC-BERMUDEZ', name: 'Bermúdez', state_id: 'SUC' },
  { id: 'SUC-BOLIVAR', name: 'Bolívar', state_id: 'SUC' },
  { id: 'SUC-CAJIGAL', name: 'Cajigal', state_id: 'SUC' },
  { id: 'SUC-ACOSTA', name: 'Cruz Salmerón Acosta', state_id: 'SUC' },
  { id: 'SUC-LIBERTADOR', name: 'Libertador', state_id: 'SUC' },
  { id: 'SUC-MARINO', name: 'Mariño', state_id: 'SUC' },
  { id: 'SUC-MEJIA', name: 'Mejía', state_id: 'SUC' },
  { id: 'SUC-MONTES', name: 'Montes', state_id: 'SUC' },
  { id: 'SUC-RIBERO', name: 'Ribero', state_id: 'SUC' },
  { id: 'SUC-SUCRE', name: 'Sucre', state_id: 'SUC' },
  { id: 'SUC-VALDEZ', name: 'Valdez', state_id: 'SUC' },

  // Táchira
  { id: 'TAC-BELLO', name: 'Andrés Bello', state_id: 'TAC' },
  { id: 'TAC-COSTA', name: 'Antonio Rómulo Costa', state_id: 'TAC' },
  { id: 'TAC-AYACUCHO', name: 'Ayacucho', state_id: 'TAC' },
  { id: 'TAC-BOLIVAR', name: 'Bolívar', state_id: 'TAC' },
  { id: 'TAC-CARDENAS', name: 'Cárdenas', state_id: 'TAC' },
  { id: 'TAC-CORDOBA', name: 'Córdoba', state_id: 'TAC' },
  { id: 'TAC-FEO', name: 'Fernández Feo', state_id: 'TAC' },
  { id: 'TAC-MIRANDA', name: 'Francisco de Miranda', state_id: 'TAC' },
  { id: 'TAC-HEVIA', name: 'García de Hevia', state_id: 'TAC' },
  { id: 'TAC-GUASIMOS', name: 'Guásimos', state_id: 'TAC' },
  { id: 'TAC-INDEPENDENCIA', name: 'Independencia', state_id: 'TAC' },
  { id: 'TAC-JAUREGUI', name: 'Jáuregui', state_id: 'TAC' },
  { id: 'TAC-VARGAS', name: 'José María Vargas', state_id: 'TAC' },
  { id: 'TAC-JUNIN', name: 'Junín', state_id: 'TAC' },
  { id: 'TAC-LIBERTAD', name: 'Libertad', state_id: 'TAC' },
  { id: 'TAC-LIBERTADOR', name: 'Libertador', state_id: 'TAC' },
  { id: 'TAC-LOBATERA', name: 'Lobatera', state_id: 'TAC' },
  { id: 'TAC-MICHELENA', name: 'Michelena', state_id: 'TAC' },
  { id: 'TAC-PANAMERICANO', name: 'Panamericano', state_id: 'TAC' },
  { id: 'TAC-URENA', name: 'Pedro María Ureña', state_id: 'TAC' },
  { id: 'TAC-URDANETA', name: 'Rafael Urdaneta', state_id: 'TAC' },
  { id: 'TAC-MALDONADO', name: 'Samuel Darío Maldonado', state_id: 'TAC' },
  { id: 'TAC-SAN_CRISTOBAL', name: 'San Cristóbal', state_id: 'TAC' },
  { id: 'TAC-SEBORUCO', name: 'Seboruco', state_id: 'TAC' },
  { id: 'TAC-RODRIGUEZ', name: 'Simón Rodríguez', state_id: 'TAC' },
  { id: 'TAC-SUCRE', name: 'Sucre', state_id: 'TAC' },
  { id: 'TAC-TORBES', name: 'Torbes', state_id: 'TAC' },
  { id: 'TAC-URIBANTE', name: 'Uribante', state_id: 'TAC' },
  { id: 'TAC-SAN_JUDAS', name: 'San Judas Tadeo', state_id: 'TAC' },

  // Trujillo
  { id: 'TRU-BELLO', name: 'Andrés Bello', state_id: 'TRU' },
  { id: 'TRU-BOCONO', name: 'Boconó', state_id: 'TRU' },
  { id: 'TRU-BOLIVAR', name: 'Bolívar', state_id: 'TRU' },
  { id: 'TRU-CANDELARIA', name: 'Candelaria', state_id: 'TRU' },
  { id: 'TRU-CARACHE', name: 'Carache', state_id: 'TRU' },
  { id: 'TRU-CARVAJAL', name: 'Carvajal', state_id: 'TRU' },
  { id: 'TRU-ESCUQUE', name: 'Escuque', state_id: 'TRU' },
  { id: 'TRU-CAMPO_ELIAS', name: 'Juan Vicente Campo Elías', state_id: 'TRU' },
  { id: 'TRU-CEIBA', name: 'La Ceiba', state_id: 'TRU' },
  { id: 'TRU-MIRANDA', name: 'Miranda', state_id: 'TRU' },
  { id: 'TRU-MONTE_CARMELO', name: 'Monte Carmelo', state_id: 'TRU' },
  { id: 'TRU-MOTATAN', name: 'Motatán', state_id: 'TRU' },
  { id: 'TRU-PAMPAN', name: 'Pampán', state_id: 'TRU' },
  { id: 'TRU-PAMPANITO', name: 'Pampanito', state_id: 'TRU' },
  { id: 'TRU-RANGEL', name: 'Rafael Rangel', state_id: 'TRU' },
  { id: 'TRU-SAN_RAFAEL', name: 'San Rafael de Carvajal', state_id: 'TRU' },
  { id: 'TRU-SUCRE', name: 'Sucre', state_id: 'TRU' },
  { id: 'TRU-TRUJILLO', name: 'Trujillo', state_id: 'TRU' },
  { id: 'TRU-URDANETA', name: 'Urdaneta', state_id: 'TRU' },
  { id: 'TRU-VALERA', name: 'Valera', state_id: 'TRU' },

  // Yaracuy
  { id: 'YAR-BASTIDAS', name: 'Arístides Bastidas', state_id: 'YAR' },
  { id: 'YAR-BOLIVAR', name: 'Bolívar', state_id: 'YAR' },
  { id: 'YAR-BRUZUAL', name: 'Bruzual', state_id: 'YAR' },
  { id: 'YAR-COCOROTE', name: 'Cocorote', state_id: 'YAR' },
  { id: 'YAR-INDEPENDENCIA', name: 'Independencia', state_id: 'YAR' },
  { id: 'YAR-PAEZ', name: 'José Antonio Páez', state_id: 'YAR' },
  { id: 'YAR-TRINIDAD', name: 'La Trinidad', state_id: 'YAR' },
  { id: 'YAR-MONGE', name: 'Manuel Monge', state_id: 'YAR' },
  { id: 'YAR-NIRGUA', name: 'Nirgua', state_id: 'YAR' },
  { id: 'YAR-PENA', name: 'Peña', state_id: 'YAR' },
  { id: 'YAR-SAN_FELIPE', name: 'San Felipe', state_id: 'YAR' },
  { id: 'YAR-SUCRE', name: 'Sucre', state_id: 'YAR' },
  { id: 'YAR-URACHICHE', name: 'Urachiche', state_id: 'YAR' },
  { id: 'YAR-VEROES', name: 'Veroes', state_id: 'YAR' },

  // Zulia
  { id: 'ZUL-PADILLA', name: 'Almirante Padilla', state_id: 'ZUL' },
  { id: 'ZUL-BARALT', name: 'Baralt', state_id: 'ZUL' },
  { id: 'ZUL-CABIMAS', name: 'Cabimas', state_id: 'ZUL' },
  { id: 'ZUL-CATATUMBO', name: 'Catatumbo', state_id: 'ZUL' },
  { id: 'ZUL-COLON', name: 'Colón', state_id: 'ZUL' },
  { id: 'ZUL-PULGAR', name: 'Francisco Javier Pulgar', state_id: 'ZUL' },
  { id: 'ZUL-LOSSADA', name: 'Jesús Enrique Lossada', state_id: 'ZUL' },
  { id: 'ZUL-SEMPRUN', name: 'Jesús María Semprún', state_id: 'ZUL' },
  { id: 'ZUL-URDANETA', name: 'La Cañada de Urdaneta', state_id: 'ZUL' },
  { id: 'ZUL-LAGUNILLAS', name: 'Lagunillas', state_id: 'ZUL' },
  { id: 'ZUL-MACHIQUES', name: 'Machiques de Perijá', state_id: 'ZUL' },
  { id: 'ZUL-MARA', name: 'Mara', state_id: 'ZUL' },
  { id: 'ZUL-MARACAIBO', name: 'Maracaibo', state_id: 'ZUL' },
  { id: 'ZUL-MIRANDA', name: 'Miranda', state_id: 'ZUL' },
  { id: 'ZUL-GUAJIRA', name: 'Guajira', state_id: 'ZUL' },
  { id: 'ZUL-PERIJA', name: 'Rosario de Perijá', state_id: 'ZUL' },
  { id: 'ZUL-SAN_FRANCISCO', name: 'San Francisco', state_id: 'ZUL' },
  { id: 'ZUL-SANTA_RITA', name: 'Santa Rita', state_id: 'ZUL' },
  { id: 'ZUL-BOLIVAR', name: 'Simón Bolívar', state_id: 'ZUL' },
  { id: 'ZUL-SUCRE', name: 'Sucre', state_id: 'ZUL' },
  { id: 'ZUL-RODRIGUEZ', name: 'Valmore Rodríguez', state_id: 'ZUL' }
].sort((a, b) => a.name.localeCompare(b.name));

export function getMunicipalitiesByState(stateId: string): VenezuelaMunicipality[] {
  return VENEZUELA_MUNICIPALITIES.filter((m) => m.state_id === stateId);
}

function normalizeGeoName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^estado\s+/i, '')
    .trim()
    .toLowerCase();
}

/**
 * Busca un estado de Venezuela por ID (ej. 'ANZ') o por nombre (ej. 'Anzoátegui', 'anzoategui').
 */
export function findVenezuelaState(stateQuery?: string | null): VenezuelaState | undefined {
  if (!stateQuery) return undefined;
  const trimmed = stateQuery.trim();
  if (!trimmed) return undefined;

  const upper = trimmed.toUpperCase();
  const byId = VENEZUELA_STATES.find((s) => s.id === upper);
  if (byId) return byId;

  const normalized = normalizeGeoName(trimmed);
  return VENEZUELA_STATES.find((s) => normalizeGeoName(s.name) === normalized);
}

/**
 * Retorna la lista de municipios de un estado (por ID o nombre).
 */
export function getMunicipalitiesForState(stateQuery?: string | null): VenezuelaMunicipality[] {
  const state = findVenezuelaState(stateQuery);
  if (!state) return [];
  return getMunicipalitiesByState(state.id);
}

/**
 * Determina si un campo tiene el modificador :municipios (selector de municipios del estado).
 */
export function isMunicipiosField(fieldConfig?: { modifiers?: string[] }): boolean {
  const mods = (fieldConfig?.modifiers || []).map((m) => m.toLowerCase());
  return mods.includes('municipios') || mods.includes('municipio');
}

/**
 * Determina si un campo de municipio está configurado en la plantilla para usar el nombre largo/oficial.
 */
export function isLongMunicipioField(fieldConfig?: { modifiers?: string[] }): boolean {
  const mods = (fieldConfig?.modifiers || []).map((m) => m.toLowerCase());
  return mods.includes('largo') || mods.includes('long');
}

/**
 * Formatea un nombre de municipio en su versión larga/oficial o corta según la configuración.
 */
export function formatMunicipalityOption(name: string, useLong: boolean): string {
  if (!name) return '';
  return useLong ? obtenerNombreLargoMunicipio(name) : name.trim();
}

/**
 * Nombres oficiales o largos conocidos para municipios de Venezuela.
 * Utilizado para sugerir automáticamente el nombre protocolar completo en la configuración institucional.
 */
export const MUNICIPIOS_NOMBRES_LARGOS: Record<string, string> = {
  // Anzoátegui
  'urbaneja': 'Municipio Turístico "El Morro" Licenciado Diego Bautista Urbaneja',
  'diego bautista urbaneja': 'Municipio Turístico "El Morro" Licenciado Diego Bautista Urbaneja',
  'guanta': 'Municipio Autónomo Guanta',
  'juan antonio sotillo': 'Municipio Juan Antonio Sotillo',
  'sotillo': 'Municipio Juan Antonio Sotillo',
  'simon bolivar': 'Municipio Simón Bolívar',
  'simón bolívar': 'Municipio Simón Bolívar',
  'bolivar': 'Municipio Simón Bolívar',
  'bolívar': 'Municipio Simón Bolívar',
  'anaco': 'Municipio Anaco',
  'simon rodriguez': 'Municipio Simón Rodríguez',
  'simón rodríguez': 'Municipio Simón Rodríguez',
  'manuel ezequiel bruzual': 'Municipio Manuel Ezequiel Bruzual',
  'bruzual': 'Municipio Manuel Ezequiel Bruzual',
  'pedro maria freites': 'Municipio Pedro María Freites',
  'freites': 'Municipio Pedro María Freites',
  'piritu': 'Municipio Píritu',
  'píritu': 'Municipio Píritu',
  'san jose de guanipa': 'Municipio San José de Guanipa',
  'guanipa': 'Municipio San José de Guanipa',

  // Nueva Esparta
  'maneiro': 'Municipio Bolivariano General en Jefe Bartolomé Maneiro',
  'mariño': 'Municipio General en Jefe Santiago Mariño',
  'marino': 'Municipio General en Jefe Santiago Mariño',
  'arismendi': 'Municipio Arismendi',
  'garcia': 'Municipio Almirante José María García',
  'garcía': 'Municipio Almirante José María García',
  'gomez': 'Municipio Gómez',
  'gómez': 'Municipio Gómez',
  'marcano': 'Municipio Gaspar Marcano',
  'diaz': 'Municipio Antonio Díaz',
  'díaz': 'Municipio Antonio Díaz',
  'tubores': 'Municipio Tubores',
  'antolin del campo': 'Municipio Antolín del Campo',
  'antolín del campo': 'Municipio Antolín del Campo',
  'villalba': 'Municipio Villalba',
  'peninsula de macanao': 'Municipio Península de Macanao',
  'península de macanao': 'Municipio Península de Macanao',
};

/**
 * Obtiene la sugerencia de nombre largo / oficial para un municipio dado.
 */
export function obtenerNombreLargoSugerido(municipio: string): string {
  if (!municipio) return '';
  const key = municipio.trim().toLowerCase();
  if (MUNICIPIOS_NOMBRES_LARGOS[key]) {
    return MUNICIPIOS_NOMBRES_LARGOS[key];
  }
  // Buscar coincidencia parcial si el municipio contiene palabras clave
  const entries = Object.entries(MUNICIPIOS_NOMBRES_LARGOS);
  for (const [k, v] of entries) {
    if (key.includes(k) || k.includes(key)) {
      return v;
    }
  }
  // Si no se encuentra, retornar un prefijo estándar si aún no lo tiene
  if (!key.startsWith('municipio')) {
    return `Municipio ${municipio.trim()}`;
  }
  return municipio.trim();
}

export const obtenerNombreLargoMunicipio = obtenerNombreLargoSugerido;

