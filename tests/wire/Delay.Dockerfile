# Measured policy with an artificial transport delay. Local diagnostics only.
ARG PLAYER_IMAGE=expedition-policy:local
FROM ${PLAYER_IMAGE}
COPY --chmod=0444 delay.py ./
CMD ["python","delay.py"]
