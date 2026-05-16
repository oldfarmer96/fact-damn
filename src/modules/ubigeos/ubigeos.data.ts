export interface UbigeoItem {
  code: string;
  region: string;
  province: string;
  district: string;
}

export const UBIGEO_DATA: UbigeoItem[] = [
  { code: '150101', region: 'LIMA', province: 'LIMA', district: 'LIMA' },
  { code: '150102', region: 'LIMA', province: 'LIMA', district: 'ANCON' },
  { code: '150103', region: 'LIMA', province: 'LIMA', district: 'ATE' },
  {
    code: '040101',
    region: 'AREQUIPA',
    province: 'AREQUIPA',
    district: 'AREQUIPA',
  },
  {
    code: '040109',
    region: 'AREQUIPA',
    province: 'AREQUIPA',
    district: 'MIRAFLORES',
  },
  {
    code: '130101',
    region: 'LA LIBERTAD',
    province: 'TRUJILLO',
    district: 'TRUJILLO',
  },
  {
    code: '130104',
    region: 'LA LIBERTAD',
    province: 'TRUJILLO',
    district: 'HUANCHACO',
  },
  { code: '080101', region: 'CUSCO', province: 'CUSCO', district: 'CUSCO' },
  { code: '080108', region: 'CUSCO', province: 'CUSCO', district: 'WANCHAQ' },
  { code: '200101', region: 'PIURA', province: 'PIURA', district: 'PIURA' },
  { code: '200108', region: 'PIURA', province: 'PIURA', district: 'CASTILLA' },
  { code: '230101', region: 'TACNA', province: 'TACNA', district: 'TACNA' },
];
