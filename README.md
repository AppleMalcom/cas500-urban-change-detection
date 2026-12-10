# 국토위성 1호 ARD 기반 도시 변화 후보 탐지 및 웹 시각화

*Detection and Web Visualization of Potential Urban Changes Using CAS500-1 Analysis Ready Data*

- 서울특별시 강동구 둔촌동 일대의 국토위성 1호 분석준비자료(Analysis Ready Data, ARD)를 활용한 도시 변화 후보 탐지 연구입니다.
- 세 시점의 영상에 DSIFN-CD로 사전학습한 ChangeFormerV6를 추가 학습 없이 적용하고, 탐지 결과를 비교·조회할 수 있는 HTML 웹 뷰어를 구현했습니다.
- 본 연구는 2026학년도 2학기 서울대학교 건설환경도시공학부 대학원 과목 「위성영상특론」의 개인 연구 프로젝트로 수행했습니다.
- 작성자: 서울대학교 건설환경도시공학부 공간정보센터 이창현 전임연구원 ([malcom@snu.ac.kr](mailto:malcom@snu.ac.kr))

## 웹 뷰어 다운로드

[**HTML 웹 뷰어 다운로드 페이지**](https://github.com/AppleMalcom/cas500-urban-change-detection/blob/main/dundchon-change-viewer.html)

1. 위 링크에서 GitHub의 **Download raw file**(원본 파일 다운로드) 버튼을 선택합니다.
2. 다운로드한 `dundchon-change-viewer.html`을 Chrome 또는 Edge 등의 웹 브라우저에서 엽니다.
3. 비교할 두 촬영일을 선택하고 원본 RGB 영상과 변화 후보, 분석 제외 영역을 확인합니다.

웹 뷰어는 사전에 산출한 연구 결과를 포함하는 단일 HTML 파일입니다. 뷰어 실행에는 Python, GPU, 모델 가중치 또는 원본 ARD 파일이 필요하지 않습니다. 별도의 실시간 변화 탐지를 수행하는 서비스는 아닙니다.

## 1. 연구 자료

국토지리정보원 국토정보맵에서 제공하는 둔촌동 올림픽파크 포레온 일대의 동일 도엽(37705096)을 대상으로 합니다. 국토위성 1호(CAS500-1)의 AEISS-C 센서로 촬영한 L3A ARD를 사용했습니다. 영상의 공간해상도는 2 m이며 크기는 가로 1,112픽셀, 세로 1,393픽셀입니다.

| 시점 | 촬영일 | 도엽번호 |
| --- | --- | --- |
| T1 | 2023-11-18 | 37705096 |
| T2 | 2024-11-12 | 37705096 |
| T3 | 2025-12-22 | 37705096 |

자료 출처: [국토지리정보원 국토정보맵](https://map.ngii.go.kr/)

**자료 공개 범위:** 이 저장소는 연구 분석 코드와 완성된 HTML 웹 뷰어를 제공합니다. 국토정보맵에서 내려받은 원본 ARD(TIFF, 보조 XML, 품질 마스크), 전처리 자료, 모델 가중치 및 중간 분석 산출물은 제공하지 않습니다. HTML에는 결과 조회에 필요한 RGB 시각화 이미지와 탐지 결과가 포함되어 있으며, 원본 ARD 제품 자체를 제공하는 것은 아닙니다. 분석을 재실행하려면 해당 자료를 국토정보맵에서 직접 확보해야 합니다. 자료의 이용에는 원 제공기관의 이용 조건이 적용됩니다.

## 2. 분석 방법

1. 보조 XML의 공간정보를 이용해 영상과 품질 마스크에 지리참조를 부여하고, 재표본화 없이 EPSG:5179 좌표계의 GeoTIFF로 저장합니다.
2. 세 시점에서 ValidData=1인 픽셀을 통합해 RGB 밴드별 공통 2–98백분위 변환 범위를 산출합니다.
3. NoData, MissingData, Saturation, ValidData 및 두 구름 마스크(CloudMapHigh, CloudMapLow)를 이용해 시점별 유효 영역을 구성하고, 비교하는 두 시점의 유효 영역 교집합을 최종 판정 및 집계 대상으로 설정합니다.
4. 영상을 256 × 256픽셀 패치로 분할합니다. 가로·세로 128픽셀씩 이동하며, 원본 영상의 오른쪽 40픽셀과 아래쪽 15픽셀에 반사 패딩을 적용합니다.
5. 같은 위치의 두 시점 RGB 패치를 정규화하여 DSIFN-CD로 사전학습한 ChangeFormerV6에 추가 학습 없이 입력합니다. 세 비교 조합에서 각각 80쌍씩 총 240쌍을 추론합니다.
6. Softmax로 산출한 변화 확률을 중첩 픽셀별로 평균하고 패딩을 제거합니다. 유효 영역에서 평균 변화 확률이 0.5를 초과한 픽셀을 변화 후보로 분류하며, 분석 제외 영역은 NoData로 구분합니다.

### ChangeFormer 실험 설정

| 항목 | 설정 |
| --- | --- |
| 모델 | ChangeFormerV6 |
| 사전학습 데이터셋 | DSIFN-CD |
| 입력 | RGB, 3채널 |
| 입력 정규화 | uint8 → float32, −1~1 |
| 패치 크기 / Stride | 256 × 256 / 128 |
| Embedding dimension | 256 |
| Batch size | 2 |
| 변화 후보 판정 | 평균 변화 확률 > 0.5 |
| 추가 학습 | 없음 |

공식 모델 및 가중치 출처: [ChangeFormer 공식 GitHub 저장소](https://github.com/wgcban/ChangeFormer) · [공식 가중치 릴리스 v0.1.0](https://github.com/wgcban/ChangeFormer/releases/tag/v0.1.0)

## 3. 탐지 결과 및 웹 시각화

변화 후보 비율은 각 시점 쌍의 유효 픽셀 수를 분모로 산출했습니다.

| 비교 시점 | 유효 픽셀 수 | 분석 제외 픽셀 수 | 변화 후보 픽셀 수 | 변화 후보 비율 |
| --- | ---: | ---: | ---: | ---: |
| T1–T2 | 1,534,629 | 14,387 | 68 | 0.0044% |
| T2–T3 | 1,534,538 | 14,478 | 565 | 0.0368% |
| T1–T3 | 1,541,389 | 7,627 | 19,485 | 1.2641% |

T1–T3 결과에서 동측 구역의 일부 변화 후보는 원본 영상에서 지표면 변화가 관찰된 위치와 일치했습니다. 북측 아파트 구역에서는 센서 관측각과 그림자 차이가 일부 오탐에 영향을 주었을 가능성이 있습니다.

HTML 웹 뷰어에서는 두 촬영일을 선택해 사전에 산출한 결과를 조회할 수 있습니다. 후기 시점의 RGB 영상 위에 변화 후보는 빨간색, 분석 제외 영역은 하늘색으로 표시합니다.

### 연구 한계

- 본 결과는 사전학습 모델의 변화 후보 탐지 결과이며, 실제 도시 변화가 확정된 영역을 의미하지 않습니다.
- 국내 ARD 정답 자료를 구축하지 않았으므로 탐지 정확도(Precision, Recall, F1-score 등)는 평가하지 않았습니다.
- 센서 관측각, 태양 조명 및 영상 외관의 차이로 인해 오탐과 누락이 발생할 수 있습니다.
- 분석 범위는 단일 도엽의 세 촬영 시점으로 제한되며, 시점 쌍별 결과는 서로 독립적인 비교 결과입니다.

## 4. 저장소 구성

| 파일 | 역할 |
| --- | --- |
| [`README.md`](README.md) | 연구 소개, 실험 설정, 결과 및 이용 안내 |
| [`notebooks/위성영상판독.ipynb`](notebooks/위성영상판독.ipynb) | 영상 전처리, 품질 마스크 구성, ChangeFormer 모델 준비 및 추론, 결과 GeoTIFF 생성 |
| [`dundchon-change-viewer.html`](dundchon-change-viewer.html) | 다운로드하여 실행하는 완성된 연구 결과 웹 뷰어 |
| [`.gitignore`](.gitignore) | 로컬 영상 자료, 모델 가중치 및 생성 결과를 커밋 대상에서 제외하기 위한 설정 |

## 5. 연구 코드 실행 안내

웹 뷰어만 확인하려면 상단 다운로드 안내를 이용하면 됩니다. 아래 절차는 연구 분석을 직접 재실행하려는 경우에만 필요합니다.

1. [국토정보맵](https://map.ngii.go.kr/)에서 도엽번호 `37705096`의 세 촬영일에 해당하는 L3A ARD를 직접 내려받고 압축을 풉니다. 각 시점의 폴더에는 원본 TIFF와 보조 XML이 있어야 합니다.
2. 세 시점의 폴더를 Google Drive의 한 폴더에 배치합니다. 노트북에서 사용하는 폴더명은 아래와 같습니다.

```text
cas500-urban-change-data/
├── L3A_202402140034_20231118_37705096/
├── L3A_202412300013_20241112_37705096/
└── L3A_202602100109_20251222_37705096/
```

3. [위성영상판독.ipynb](notebooks/위성영상판독.ipynb)를 Google Colab에서 열고 GPU 런타임을 선택합니다.
4. 첫 셀에서 Google Drive를 연결하고, 두 번째 셀의 `data_dir`을 자료를 저장한 폴더로 지정합니다. 이후 셀을 위에서부터 순서대로 실행합니다.
5. 노트북은 공식 저장소에서 ChangeFormer 코드와 DSIFN-CD 사전학습 가중치를 가져오고, 전처리 자료 및 변화 후보 GeoTIFF를 지정한 데이터 폴더에 저장합니다. 모델과 가중치의 이용 조건은 [ChangeFormer 공식 저장소](https://github.com/wgcban/ChangeFormer)에서 확인해 주세요.

## 참고문헌

Bandara, W. G. C., & Patel, V. M. (2022). A transformer-based Siamese network for change detection. In IGARSS 2022 – 2022 IEEE International Geoscience and Remote Sensing Symposium (pp. 207–210). IEEE. [공식 구현](https://github.com/wgcban/ChangeFormer)
