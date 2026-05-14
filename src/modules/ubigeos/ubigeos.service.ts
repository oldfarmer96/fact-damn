import { Injectable, NotFoundException } from '@nestjs/common';
import {
  UbigeoDistrictQueryDto,
  UbigeoProvinceQueryDto,
  UbigeoSearchQueryDto,
} from './dto/ubigeo-query.dto';
import { UBIGEO_DATA } from './ubigeos.data';

@Injectable()
export class UbigeosService {
  regions() {
    const data = [...new Set(UBIGEO_DATA.map((item) => item.region))].sort();
    return { success: true, data };
  }

  provinces(query: UbigeoProvinceQueryDto) {
    const region = query.region.trim().toUpperCase();
    const data = [
      ...new Set(
        UBIGEO_DATA.filter((item) => item.region === region).map(
          (item) => item.province,
        ),
      ),
    ].sort();

    return { success: true, data };
  }

  districts(query: UbigeoDistrictQueryDto) {
    const region = query.region.trim().toUpperCase();
    const province = query.province.trim().toUpperCase();

    const data = UBIGEO_DATA.filter(
      (item) => item.region === region && item.province === province,
    )
      .map((item) => ({
        code: item.code,
        district: item.district,
      }))
      .sort((a, b) => a.district.localeCompare(b.district));

    return { success: true, data };
  }

  search(query: UbigeoSearchQueryDto) {
    const term = query.q.trim().toUpperCase();
    const region = query.region?.trim().toUpperCase();
    const province = query.province?.trim().toUpperCase();

    const data = UBIGEO_DATA.filter((item) => {
      const searchable = `${item.code} ${item.region} ${item.province} ${item.district}`;
      if (!searchable.includes(term)) return false;
      if (region && item.region !== region) return false;
      if (province && item.province !== province) return false;
      return true;
    }).map((item) => this.mapUbigeo(item));

    return { success: true, data };
  }

  findOne(code: string) {
    const ubigeo = UBIGEO_DATA.find((item) => item.code === code);

    if (!ubigeo) throw new NotFoundException('Ubigeo no encontrado');

    return { success: true, data: this.mapUbigeo(ubigeo) };
  }

  private mapUbigeo(item: {
    code: string;
    region: string;
    province: string;
    district: string;
  }) {
    return {
      code: item.code,
      region: item.region,
      province: item.province,
      district: item.district,
    };
  }
}
