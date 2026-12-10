# 국토위성 1호 ARD 기반 도시 변화 후보 탐지 및 웹 시각화

*Detection and Web Visualization of Potential Urban Changes Using CAS500-1 Analysis Ready Data*

- 2026학년도 2학기 서울대학교 건설환경도시공학부 대학원 과목 「위성영상특론」 개인 연구 프로젝트
- 작성자: 서울대학교 건설환경도시공학부 공간정보센터 이창현 전임연구원 ([malcom@snu.ac.kr](mailto:malcom@snu.ac.kr))

국토위성 ARD의 세 시점 영상에 사전학습된 ChangeFormerV6를 적용하여 도시 변화 후보를 탐지하고, 탐지 결과를 조회할 수 있는 HTML 웹 뷰어를 구현한다.

## 웹 뷰어 다운로드

[**HTML 웹 뷰어 다운로드 페이지**](https://github.com/AppleMalcom/cas500-urban-change-detection/blob/main/dundchon-change-viewer.html)

웹 뷰어는 사전에 산출한 연구 결과를 포함하는 단일 HTML 파일이다. 실행에 Python, GPU, 모델 가중치 및 원본 ARD가 필요하지 않으며, 실시간 추론을 수행하지 않는다.

## 1. 사용한 데이터

### 1.1 국토위성 ARD

- 위성·센서: CAS500-1 · AEISS-C
- 처리 수준: L3A
- 대상 지역: 서울특별시 강동구 둔촌동 올림픽파크 포레온 일대
- 도엽번호: 37705096
- 공간해상도: 2m
- 영상 크기: 1,112 × 1,393픽셀 (너비 × 높이)
- 출처: [국토지리정보원 국토정보맵](https://map.ngii.go.kr/)

| **시점** | **촬영일** |
| --- | --- |
| T1 | 2023-11-18 |
| T2 | 2024-11-12 |
| T3 | 2025-12-22 |

### 1.2 자료 구성 및 공개 범위

| **자료** | **구성** |
| --- | --- |
| 분광 밴드 | R, G, B, NIR |
| 품질 마스크 | NoData, MissingData, Saturation, ValidData, CloudMapHigh, CloudMapLow, Water |
| 보조 XML | 영상 크기, 픽셀 간격, 모서리 좌표, 촬영 조건 등 |

이 저장소는 연구 코드와 완성된 HTML 웹 뷰어를 제공한다. 원본 ARD, 전처리 자료, 모델 가중치 및 중간 분석 산출물은 제공하지 않는다. HTML에는 RGB 시각화 이미지와 탐지 결과가 포함된다. 원천 자료의 이용에는 제공기관의 이용 조건이 적용된다.

## 2. 변화 후보 탐지 원리

### 2.1 지리참조 및 전처리

보조 XML의 모서리 좌표를 EPSG:4737에서 EPSG:5179로 변환한다. 재표본화 없이 영상과 품질 마스크를 GeoTIFF로 저장한다.

세 시점에서 ValidData=1인 픽셀을 통합해 RGB 밴드별 2–98백분위를 산출하고, 동일한 변환 범위를 적용한다.

| **품질 마스크** | **적용 기준** |
| --- | --- |
| NoData, MissingData, Saturation | 표시된 픽셀 제외 |
| ValidData | 값이 0인 픽셀 제외 |
| CloudMapHigh, CloudMapLow | 두 마스크의 합집합 제외 |
| Water | 제외 기준으로 사용하지 않음 |

두 시점의 유효 영역 교집합을 최종 판정 및 집계 대상으로 설정한다.

### 2.2 ChangeFormer 추론

| **항목** | **설정** |
| --- | --- |
| 모델 | ChangeFormerV6 |
| 사전학습 데이터셋 | DSIFN-CD |
| 입력 | RGB, 3채널 |
| 입력 정규화 | uint8 → float32, −1~1 |
| Patch size | 256 × 256 |
| Stride | 128 |
| Embedding dimension | 256 |
| Batch size | 2 |
| 추가 학습 | 없음 |

오른쪽 40픽셀과 아래쪽 15픽셀에 반사 패딩을 적용한다. 시점당 80개 패치를 생성하고, 동일 위치의 패치를 시점 쌍별로 비교한다. 세 조합에서 총 240쌍을 추론한다.

모델 및 가중치 출처: [ChangeFormer 공식 저장소](https://github.com/wgcban/ChangeFormer), [v0.1.0 릴리스](https://github.com/wgcban/ChangeFormer/releases/tag/v0.1.0)

### 2.3 결과 복원 및 판정

Softmax로 산출한 변화 확률을 중첩 픽셀별로 평균하고 패딩을 제거한다. 유효 픽셀에 다음 기준을 적용한다.

| **구분** | **판정 조건** | **마스크 값** |
| --- | --- | ---: |
| 변화 후보 | 평균 변화 확률 > 0.5 | 1 |
| 비변화 | 평균 변화 확률 ≤ 0.5 | 0 |
| 분석 제외 | 두 시점의 공통 유효 영역에 포함되지 않는 픽셀 | 255 (NoData) |

변화 확률 지도와 변화 후보 마스크는 원본 도엽의 좌표계와 격자를 유지한 GeoTIFF로 저장한다.

## 3. 탐지 결과

### 3.1 시점 쌍별 결과

| **비교 시점** | **유효 픽셀** | **분석 제외 픽셀** | **변화 후보 픽셀** | **후보 비율** |
| --- | ---: | ---: | ---: | ---: |
| T1–T2 | 1,534,629 | 14,387 | 68 | 0.0044% |
| T2–T3 | 1,534,538 | 14,478 | 565 | 0.0368% |
| T1–T3 | 1,541,389 | 7,627 | 19,485 | 1.2641% |

변화 후보 비율은 각 시점 쌍의 유효 픽셀 수를 분모로 산출한다.

### 3.2 해석 범위

T1–T3 비교에서 동측 구역의 일부 변화 후보는 원본 영상에서 지표면 변화가 관찰된 위치와 일치하였다. 북측 아파트 구역에서는 센서 관측각과 그림자 차이가 오탐에 영향을 주었을 가능성이 있다.

변화 후보는 실제 도시 변화가 확정된 영역을 의미하지 않는다. 국내 ARD 정답 자료가 없으므로 탐지 정확도(Precision, Recall, F1-score 등)는 평가하지 않았다. 분석 범위는 단일 도엽의 세 촬영 시점이며, 각 시점 쌍의 결과는 독립적인 비교 결과이다.

### 3.3 웹 시각화

두 촬영일을 선택하면 후기 시점의 RGB 영상 위에 변화 후보를 빨간색, 분석 제외 영역을 하늘색으로 표시한다.

## 4. 코드 설명

| **파일** | **역할** |
| --- | --- |
| [`notebooks/위성영상판독.ipynb`](notebooks/위성영상판독.ipynb) | 지리참조, RGB 전처리, 품질 마스크 구성, 모델 준비·추론 및 결과 복원을 수행한다. |
| [`dundchon-change-viewer.html`](dundchon-change-viewer.html) | 사전에 산출한 변화 후보와 원본 RGB 영상을 조회하는 완성된 웹 뷰어이다. |
| [`.gitignore`](.gitignore) | 원본 영상, 모델 가중치 및 중간 산출물의 커밋을 방지하기 위한 설정이다. |

## 5. 코드 실행 안내

연구 결과만 확인하는 경우 상단의 HTML 웹 뷰어를 다운로드한다. 분석을 직접 실행하는 경우 다음 절차를 따른다.

1. [국토정보맵](https://map.ngii.go.kr/)에서 도엽번호 `37705096`의 세 시점 L3A ARD를 다운로드하고 압축을 푼다.
2. 원본 TIFF와 보조 XML이 포함된 시점별 폴더를 Google Drive에 배치한다. 데이터 폴더 구조는 다음과 같다.

```text
cas500-urban-change-data/
├── L3A_202402140034_20231118_37705096/
├── L3A_202412300013_20241112_37705096/
└── L3A_202602100109_20251222_37705096/
```

3. [위성영상판독.ipynb](notebooks/위성영상판독.ipynb)를 Google Colab에서 열고 GPU 런타임을 선택한다.
4. 첫 셀에서 Google Drive를 연결하고, 두 번째 셀의 `data_dir`에 데이터 폴더 경로를 지정한다.
5. 셀을 위에서부터 순서대로 실행한다.

노트북은 ChangeFormer 공식 코드와 DSIFN-CD 사전학습 가중치를 가져오고, 전처리 및 추론 결과를 지정된 데이터 폴더에 저장한다.

## 참고문헌

Bandara, W. G. C., & Patel, V. M. (2022). A transformer-based Siamese network for change detection. In IGARSS 2022 – 2022 IEEE International Geoscience and Remote Sensing Symposium (pp. 207–210). IEEE.
