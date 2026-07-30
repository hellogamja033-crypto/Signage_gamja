-- 제품 대표 이미지 컬럼 추가
-- sqlcmd -S localhost -d Sinage -i signage_phase4_products_image.sql -f 65001

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH(N'dbo.signage_products', N'image_path') IS NULL
BEGIN
    ALTER TABLE dbo.signage_products ADD image_path NVARCHAR(500) NULL;
END
GO
