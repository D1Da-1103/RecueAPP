# Nguồn dữ liệu khu vực

`03_areas.sql` được sinh bởi `scripts/build-areas.mjs` (`npm run build:areas`), không sửa tay.

| Dữ liệu | Nguồn | Phiên bản |
|---|---|---|
| Tỉnh/thành, phường/xã/đặc khu hiện hành | [ThangLeQuoc/vietnamese-provinces-database](https://github.com/ThangLeQuoc/vietnamese-provinces-database) | v5.2.0, commit `8b78ba51`, tới Nghị quyết 388/NQ-UBTVQH16 (hiệu lực 20/09/2026) |
| Quận/huyện cũ -> phường/xã hiện hành | [tranngocminhhieu/vietnamadminunits](https://github.com/tranngocminhhieu/vietnamadminunits) | commit `7fac8c45` (08/10/2025) |

## Đã đối chiếu (26/12/2026)

- Hai nguồn có cùng 3.321 mã phường/xã, cùng tỉnh. Tên chỉ khác cách đặt dấu (Hoà/Hòa) và 22 xã đã thành phường năm 2026.
- Tổng số: 34 tỉnh/thành, trong đó 9 thành phố trực thuộc trung ương; 709 phường, 2.599 xã, 13 đặc khu.
- Số phường/xã của Bắc Ninh, Đồng Nai, Tây Ninh, Lạng Sơn, Quảng Ngãi khớp với số liệu công bố theo nghị quyết. Có test trong `tests/db/areas.test.ts`.

## Hạn chế

- TP.HCM đã thông qua đề án chuyển 29 xã thành phường (27/08/2026). Tới ngày đối chiếu chưa tìm thấy nghị quyết của Ủy ban Thường vụ Quốc hội, nên dữ liệu vẫn để là xã. Mã và tên riêng không đổi, chỉ đổi loại.
- Quận/huyện cũ là các đơn vị tồn tại ngay trước 01/07/2025. Đơn vị bị bỏ trước đó, như Quận 2 và Quận 9 (nhập vào TP Thủ Đức), không có trong dữ liệu.
- Một phường/xã hiện hành có thể thuộc nhiều quận/huyện cũ, vì nhiều phường cũ bị chia khi sắp xếp.

## Cập nhật khi có nghị quyết mới

1. Đổi commit và số liệu `EXPECTED` trong `scripts/build-areas.mjs`, sửa số liệu trong test.
2. Chạy `npm run build:areas`, xem diff của `03_areas.sql`.
3. Chạy lại file seed trên CSDL. File chỉ thêm và cập nhật; đơn vị bị bãi bỏ phải xử lý riêng vì thẻ có thể đang dùng.

## Giấy phép

Cả hai bộ dữ liệu dùng giấy phép MIT.

### vietnamese-provinces-database

```
MIT License

Copyright (c) 2021 Thang Le Quoc

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```

### vietnamadminunits

```
MIT License

Copyright (c) 2025 Tran Ngoc Minh Hieu

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```
