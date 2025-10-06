const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const REGION = "ap-northeast-2"; 
const BUCKET_NAME = "standingparty-uploads"; 

const s3Client = new S3Client({ region: REGION });

exports.handler = async (event) => {
  try {
    const query = event.queryStringParameters || {};
    const filename = query.filename || `upload-${Date.now()}.jpg`;
    const type = query.type || "misc"; // bingo / mission 등
    const roomId = query.roomId || "unknownRoom";
    const phone = query.phone || "unknownUser";
    const missionId = query.missionId || "noMission";
    const contentType = query.contentType || "image/jpeg"; // ← 추가: 프론트에서 받은 타입

    // 파일 경로 prefix (bingo/mission 구분)
    let key;
    if (type === "bingo") {
      key = `${type}/${roomId}/${phone}/${Date.now()}_${filename}`;
    } else if (type === "mission") {
      key = `${type}/${roomId}/${missionId}/${phone}/${Date.now()}_${filename}`;
    } else {
      key = `misc/${Date.now()}_${filename}`;
    }

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      ContentType: contentType // ← 여기서 동적 ContentType 사용
    });

    // presigned URL 생성
    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // 5분
    const fileUrl = `https://${BUCKET_NAME}.s3.${REGION}.amazonaws.com/${key}`;

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ uploadUrl, fileUrl })
    };
  } catch (err) {
    console.error("❌ 업로드 URL 생성 오류:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "업로드 URL 생성 실패", error: err.message })
    };
  }
};
